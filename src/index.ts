#!/usr/bin/env -S node --no-warnings --no-deprecation

import * as fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { transpileProgram } from "./transpiler";
import { findProjectRoot } from "./utils";

/** GreyHack files can hold ~160k chars; stay under that with headroom. */
const MAX_FILE_CHARS = 155_000;

const USAGE = `Usage:
  greyts transpile <entry.ts> [options]

Options:
  -p, --print             Print the transpiled output instead of writing files
  -o, --out-dir <dir>     Output directory (default: <project root>/out)
  -n, --name <basename>   Override the output file basename
      --verbose           Print timing/diagnostics
      --ast               Print the program's AST (Abstract Syntax Tree)
  -h, --help              Show this help

Examples:
  greyts transpile src/main.ts
  greyts transpile src/main.ts -o build -n myscript -p`;

function usageError(message: string): never {
	console.error(`${message}\n\n${USAGE}`);
	process.exit(2);
}
try {
	const parsed = parseArgs({
		args: process.argv.slice(2),
		allowPositionals: true,
		options: {
			print: { type: "boolean", short: "p" },
			"out-dir": { type: "string", short: "o" },
			name: { type: "string", short: "n" },
			verbose: { type: "boolean" },
			ast: { type: "boolean" },
			help: { type: "boolean", short: "h" },
		},
	});
	const values = parsed.values;
	const positionals = parsed.positionals;

	if (values.help) {
		console.log(USAGE);
		process.exit(0);
	}

	const command = positionals[0];
	const entryArgs = positionals.slice(1);
	if (!command) usageError("No command specified.");
	if (command !== "transpile") usageError(`Invalid command: ${command}`);
	if (entryArgs.length === 0) usageError("No entry file specified.");
	if (entryArgs.length > 1)
		usageError("Only one entry file is supported (use -n to name the output).");

	const entryFile = entryArgs[0]!;
	const basename = values.name ?? path.basename(entryFile, ".ts");

	const statements = transpileProgram(entryFile, {
		verbose: !!values.verbose,
		printAst: !!values.ast,
	});

	if (values.print) {
		console.log(splitIntoFiles(statements).join("\n")); // single blob when printing
		process.exit(0);
	}

	const root = findProjectRoot(process.cwd(), "tsconfig.json");
	const outDirPath =
		typeof values["out-dir"] === "string"
			? path.resolve(values["out-dir"])
			: path.join(root, "out");
	fs.mkdirSync(outDirPath, { recursive: true });

	const chunks = splitIntoFiles(statements);
	chunks.forEach((content, i) => {
		if (i + 1 < chunks.length) content += `\nimport_code("${basename}-${i + 1}.src")`;
		const fileName = i === 0 ? `${basename}.src` : `${basename}-${i}.src`; // hmm, see note
		fs.writeFileSync(path.join(outDirPath, fileName), content);
	});
} catch (error) {
	if (error instanceof Error && "code" in error)
		usageError(`Failed to parse arguments: ${error.message}`);
	throw error;
}

/** Splits statements into GreyHack-sized chunks (≤ MAX_FILE_CHARS each). */
export function splitIntoFiles(statements: string[], maxChars = MAX_FILE_CHARS): string[] {
	const files: string[] = [];
	let content = "";
	for (const statement of statements) {
		if (content.length + statement.length > maxChars && content.length) {
			files.push(content);
			content = `${statement}\n`;
			continue;
		}
		content += `${statement}\n`;
	}
	if (content.length) files.push(content);
	return files;
}

export { transpileProgram };
