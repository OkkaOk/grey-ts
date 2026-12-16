import * as fs from "node:fs";
import * as path from "node:path";
import ts from "typescript";

import { NodeHandler } from "./nodeHandler";
import parseCode from "./parser";
import { findProjectRoot } from "./utils";

import "./visitors/assignments";
import "./visitors/classes";
import "./visitors/expressions";
import "./visitors/functions";
import "./visitors/identifiers";
import "./visitors/imports";
import "./visitors/objects";
import "./visitors/patterns";
import "./visitors/statements";
import "./visitors/variables";

import "./call_transformers/object";
import { createCheckerCaches } from "./checkerCache";

export type TranspileContext = {
	program: ts.Program;
	checker: ts.TypeChecker;
	options: TranspileOptions;
	currentFilePath: string;
	currentFolder: string;
	namespaceImports: Record<string, Set<string>>;
	namedImports: Record<string, Record<string, string>>;
	visitedFiles: Set<string>;
	output: string[];
	extraOutput: Map<ts.Node, { before: string[]; after: string[]; }>;
	/** Should the element/property access be forced to use get_property */
	forceSafeAccess?: boolean;
	/** Should the identifier be forced to use outer. prefix */
	forceOuterPrefix?: boolean;
	/**
	 * The record of identifiers to replace because they came from binding patterns
	 *
	 * The key is the identifier to replace, value is the replaceValue
	 */
	bindingElements: Record<string, string>;
	/** Parameters declared in a class constructor (e.g. `constructor(public myValue: number)`) */
	parameterProperties: string[];
	checkerCaches: ReturnType<typeof createCheckerCaches>;
	/** For for loops. Makes the generated variable names differ by incrementing this */
	stateCounter: number;

	nodeTimings: Map<string, number>;
	nodeTimerTimeStamps: Map<string, number>;

	utilitiesToInsert: Map<string, string>;
	anonFunctionsCreated: number;
};

function createContext(
	currentFileName = "file.ts",
	program: ts.Program,
	checker: ts.TypeChecker,
	options: TranspileOptions,
): TranspileContext {
	return {
		program,
		checker,
		options,
		currentFolder: process.cwd(),
		currentFilePath: path.resolve(process.cwd(), currentFileName),
		namedImports: {},
		namespaceImports: {},
		visitedFiles: new Set(),
		output: [],
		extraOutput: new Map(),
		bindingElements: {},
		parameterProperties: [],
		checkerCaches: createCheckerCaches(checker),
		stateCounter: 0,
		nodeTimings: new Map(),
		nodeTimerTimeStamps: new Map(),
		utilitiesToInsert: new Map(),
		anonFunctionsCreated: 0,
	};
}

const stringSourceFiles: Map<string, ts.SourceFile> = new Map();
export function transpileString(typescriptString: string) {
	const fileName = `file-${stringSourceFiles.size}.ts`;

	const options: ts.CompilerOptions = {
		target: ts.ScriptTarget.Latest,
		noLib: true,
		types: ["@grey-ts/types"],
		verbatimModuleSyntax: true,
		strict: true,
		strictBindCallApply: false,
		exactOptionalPropertyTypes: true,
		noImplicitReturns: true,
		noImplicitOverride: true,
		noUnusedLocals: true,
		noUnusedParameters: true,
		noFallthroughCasesInSwitch: true,
		noPropertyAccessFromIndexSignature: true,
	};

	const sourceFile = parseCode(fileName, typescriptString);
	stringSourceFiles.set(fileName, sourceFile);

	const host = ts.createCompilerHost(options);
	const originalGetSourceFile = host.getSourceFile.bind(host);

	host.getSourceFile = (name, languageVersion, onError, shouldCreateNewSourceFile) => {
		const existingSourceFile = stringSourceFiles.get(name);
		if (existingSourceFile) return existingSourceFile;

		const file = originalGetSourceFile(name, languageVersion, onError, shouldCreateNewSourceFile);
		if (file) stringSourceFiles.set(name, file);
		return file;
	};

	const program = ts.createProgram({
		rootNames: [fileName],
		options,
		host,
	});

	const checker = program.getTypeChecker();

	const ctx = createContext(fileName, program, checker, {});
	NodeHandler.transpileContext = ctx;

	NodeHandler.handle(sourceFile);

	if (ctx.utilitiesToInsert.size) {
		ctx.output.unshift(...ctx.utilitiesToInsert.values());
	}

	return ctx.output.join("\n");
}

interface TranspileOptions {
	verbose?: boolean;
	printAst?: boolean;
}

export function transpileProgram(
	entryFileRelativePath: string,
	options: TranspileOptions,
): string[] {
	if (!options.verbose) {
		console.debug = () => "";
	}

	let start = Date.now();

	const tsconfigPath = `${findProjectRoot(process.cwd(), "tsconfig.json")}/tsconfig.json`;
	const res = ts.readConfigFile(tsconfigPath, ts.sys.readFile);
	const parsed = ts.parseJsonConfigFileContent(res.config, ts.sys, path.dirname(tsconfigPath));
	// console.debug(parsed)

	// Force these options
	parsed.options.types = ["@grey-ts/types"];
	parsed.options.noLib = true;
	parsed.options.skipLibCheck = true;

	const program = ts.createProgram({
		rootNames: parsed.fileNames,
		options: parsed.options,
		// rootNames: [ctx.currentFilePath],
		// options: {
		// 	target: ts.ScriptTarget.Latest,
		// 	noLib: true,
		// 	types: ["@grey-ts/types"],
		// 	verbatimModuleSyntax: true,
		// },
	});
	const checker = program.getTypeChecker();

	console.debug(`Program creation took ${Date.now() - start} ms`);
	start = Date.now();

	const ctx = createContext(entryFileRelativePath, program, checker, options);
	NodeHandler.transpileContext = ctx;

	ctx.currentFolder = path.dirname(ctx.currentFilePath);

	if (!fs.existsSync(ctx.currentFilePath)) {
		console.error(`Error: file '${ctx.currentFilePath}' doesn't exist`);
		process.exit(1);
	}

	const entry = program.getSourceFile(ctx.currentFilePath);
	if (!entry) {
		console.error(`Error: failed to find '${ctx.currentFilePath}' from the included sources`);
		process.exit(1);
	}

	// TODO: Maybe use worker threads if it takes too long to transpile
	NodeHandler.handle(entry);

	if (ctx.utilitiesToInsert.size) {
		ctx.output.unshift(...ctx.utilitiesToInsert.values());
		ctx.utilitiesToInsert.clear();
	}

	console.debug(`Node traversal took ${Date.now() - start} ms`);

	const timingsSorted = ctx.nodeTimings
		.entries()
		.toArray()
		.sort(([, timeA], [, timeB]) => timeB - timeA);
	console.debug(
		`\nNode timings: \n${timingsSorted.map(([name, time]) => `${name}: ${time.toFixed(2)}ms`).join("\n")}`,
	);

	console.debug("Transpiling done!");
	return ctx.output;
}
