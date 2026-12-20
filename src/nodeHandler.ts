/** biome-ignore-all lint/suspicious/noExplicitAny: <> */
import * as path from "node:path";
import ts from "typescript";
import type { TranspileContext } from "./transpiler";
import { printNodeAST, startNodeTimer, stopNodeTimer } from "./utils";

type HandlerType<T extends ts.Node> = (
	node: T,
	ctx: TranspileContext,
	...extraArgs: any[]
) => string;
export class NodeHandler {
	static handlers: Map<ts.SyntaxKind, HandlerType<any>> = new Map();
	static transpileContext: TranspileContext;

	static register<T extends ts.Node>(kind: T["kind"], handler: HandlerType<T>) {
		if (this.handlers.has(kind)) throw `${ts.SyntaxKind[kind]} (${kind}) is already registered`;

		this.handlers.set(kind, handler);
	}

	static handle(node: ts.Node): string {
		startNodeTimer(node, this.transpileContext);

		const handler = this.handlers.get(node.kind);
		if (!handler) {
			process.exitCode = 1;
			console.error(
				`Unsupported syntax ${ts.SyntaxKind[node.kind]} (kind ${node.kind}) was not transpiled: ${node.getText()}`,
			);
			this.printLineAndCol(node);
			return ts.isBlock(node.parent) || ts.isSourceFile(node.parent) ? "" : "null";
		}

		// console.debug(ts.SyntaxKind[node.kind], node.kind, node.getText());
		try {
			const result = handler(node, this.transpileContext);

			if (this.transpileContext.options.verbose /*&& node.getChildCount() === 0*/) {
				stopNodeTimer(node, this.transpileContext);
			}

			const extra = this.transpileContext.extraOutput.get(node);
			if (!extra) return result;

			return [...extra.before, result, ...extra.after].join("\n");
		} catch (error) {
			process.exitCode = 1;
			console.error(error);

			this.printLineAndCol(node);
			return ts.isBlock(node.parent) || ts.isSourceFile(node.parent) ? "" : "null";
		}
	}

	// Sometimes a child node wants this ancestor node to output extra stuff
	// Like anonymous functions need to be defined in GreyScript and we need to inject the definition
	// inside the current scope.
	// TODO: Not a very clean solution. Change.
	static addExtraOutput(node: ts.Node, before: string | null, after: string | null) {
		let extra = this.transpileContext.extraOutput.get(node);
		if (!extra) {
			extra = { before: [], after: [] };
			this.transpileContext.extraOutput.set(node, extra);
		}

		if (before) extra.before.push(before);
		if (after) extra.after.push(after);
	}

	private static printLineAndCol(node: ts.Node) {
		const source = node.getSourceFile();
		const lineAndChar = source.getLineAndCharacterOfPosition(node.getStart(source, true));
		console.error(
			`At ${source.fileName}: line ${lineAndChar.line + 1}, col ${lineAndChar.character + 1}`,
		);
	}
}

// These should output nothing to GreyScript
NodeHandler.register(ts.SyntaxKind.TypeAliasDeclaration, () => "");
NodeHandler.register(ts.SyntaxKind.InterfaceDeclaration, () => "");
NodeHandler.register(ts.SyntaxKind.ModuleDeclaration, () => "");
NodeHandler.register(ts.SyntaxKind.EndOfFileToken, () => "");
NodeHandler.register(ts.SyntaxKind.EmptyStatement, () => "");

NodeHandler.register<ts.SourceFile>(ts.SyntaxKind.SourceFile, (sourceFile, ctx) => {
	if (ctx.visitedFiles.has(sourceFile.fileName)) return "";

	ctx.visitedFiles.add(sourceFile.fileName);

	if (sourceFile.isDeclarationFile) return "";

	if (
		ctx.program.isSourceFileDefaultLibrary(sourceFile) ||
		ctx.program.isSourceFileFromExternalLibrary(sourceFile)
	)
		return "";

	const prevFile = ctx.currentFilePath;

	if (ctx.options.printAst) {
		printNodeAST(sourceFile);
	}

	ctx.currentFilePath = sourceFile.fileName;
	ctx.currentFolder = path.dirname(sourceFile.fileName);
	ctx.namedImports[sourceFile.fileName] = {};
	ctx.namespaceImports[sourceFile.fileName] = new Set();

	sourceFile.forEachChild((node) => {
		const result = NodeHandler.handle(node);
		if (!result) return;

		ctx.output.push(result);
	});

	ctx.currentFilePath = prevFile;
	ctx.currentFolder = path.dirname(prevFile);

	return "";
});
