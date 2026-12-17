import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { apiNameMap, propertyAccessReplacements } from "./nameMap";
import parseCode from "./parser";
import { utilFunctions } from "./shims";
import type { TranspileContext } from "./transpiler";

const knownOperators = new Set([
	"=",
	"+",
	"+=",
	"-",
	"-=",
	"++",
	"--",
	"**",
	"&&",
	"==",
	"===",
	"!=",
	"!==",
	"??",
	"??=",
	"||=",
	"in",
	"||",
	"<",
	"<=",
	">",
	">=",
	"*",
	"/",
	"%",
	"*=",
	"/=",
	"%=",
	"**=",
	"<<=",
	">>=",
	">>>=",
	"~",
	"&",
	"|",
	"^",
	"<<",
	">>",
	">>>",
	"instanceof",
]);

export function getOperatorToken(node: ts.Node) {
	let operatorToken = ts.tokenToString(node.kind);
	if (!operatorToken) return null;

	if (!knownOperators.has(operatorToken)) throw `Can't handle operator '${operatorToken}' yet`;

	if (operatorToken === "||") operatorToken = "or";
	else if (operatorToken === "&&") operatorToken = "and";
	else if (operatorToken === "===") operatorToken = "==";
	else if (operatorToken === "!==") operatorToken = "!=";

	return operatorToken;
}

export function transformString(value: string): string {
	value = value.replaceAll('"', '""').replaceAll(String.fromCharCode(10), `\\n`);
	return value;
}

export function nodeIsFunctionReference(node: ts.Node, ctx: TranspileContext) {
	const cached = ctx.checkerCaches.isFunctionReference.get(node);
	if (cached !== undefined) return cached;

	function isReference() {
		// Not a reference
		if (
			ts.isCallOrNewExpression(node) ||
			(ts.isCallOrNewExpression(node.parent) && node === node.parent.expression)
		)
			return false;

		// Declaring a function, not referencing
		if (ts.isFunctionLike(node)) return false;

		const type = ctx.checkerCaches.getType(node);

		// If it doesn't have any call signatures, it's not even a function
		if (!type.getCallSignatures().length) return false;

		// console.debug(node.getText(), ts.SyntaxKind[node.kind]);

		// if (!type.getConstructSignatures().length)
		// 	return false;

		return true;
	}

	const result = isReference();

	ctx.checkerCaches.isFunctionReference.set(node, result);
	return result;
}

export function ancestorCount(node: ts.Node, counter: (node: ts.Node) => boolean) {
	let count = 0;
	while (node.parent) {
		node = node.parent;
		if (counter(node)) count++;
	}

	return count;
}

export function asRef(value: string): string {
	if (value[0] === "@") return value;
	return `@${value}`;
}

export function unRef(value: string): string {
	while (value[0] === "@") value = value.slice(1);
	return value;
}

export function getSourceFiles(absPath: string, ctx: TranspileContext): ts.SourceFile[] {
	if (!fs.existsSync(absPath)) throw new Error(`File ${absPath} doesn't exist`);

	const output: ts.SourceFile[] = [];

	const filePaths = [absPath];

	while (filePaths.length) {
		const file = filePaths.shift()!;
		if (path.basename(file) === "node_modules") continue;

		const stat = fs.statSync(file);
		if (stat.isDirectory()) {
			filePaths.push(...fs.readdirSync(file).map((name) => path.join(file, name)));
			continue;
		}

		if (path.extname(file) !== ".ts") continue;

		const existing = ctx.program.getSourceFile(file);
		if (existing) {
			output.push(existing);
			continue;
		}

		// TODO: Probably just error out because this could produce bad results if the file references another file
		// which would cause the typechecker to not know about the types of those.
		const source = parseCode(file, fs.readFileSync(file, { encoding: "utf-8" }));
		output.push(source);
	}

	return output;
}

export function replaceIdentifier(
	original: string,
	type: ts.Type,
	ctx: TranspileContext,
	propertyName?: string,
): string {
	if (type.isUnion()) {
		let result = original;
		for (const t of type.types) {
			result = replaceIdentifier(original, t, ctx, propertyName);
			if (result !== original) return result;
		}
		return result;
	}

	const symbol = propertyName ? type.getProperty(propertyName) : type.symbol;
	if (!symbol) return original;

	const symbolFullName = ctx.checkerCaches.fqn(symbol);

	const replaceValue: string | undefined = apiNameMap[symbolFullName];
	// console.debug(original, symbolFullName, replaceValue);
	if (!replaceValue) return original;

	// Without this for example this happens: "const oldUserInput = userInput" would turn into "@user_input = @user_input"
	const dotIndex = symbolFullName.lastIndexOf(".");
	const strToReplace = dotIndex !== -1 ? symbolFullName.slice(dotIndex + 1) : symbolFullName;
	if (strToReplace !== original) return original;

	return replaceValue;
}

export function replacePropertyAccess(original: string, ctx: TranspileContext, symbol?: ts.Symbol) {
	if (!symbol) return original;

	const symbolFullName = ctx.checkerCaches.fqn(symbol);

	const replaceValue: string | undefined = propertyAccessReplacements[symbolFullName];
	// console.debug(original, symbolFullName, replaceValue);
	if (!replaceValue || original !== symbolFullName) return original;

	return replaceValue;
}

export function findProjectRoot(dir: string, fileToSearch = "package.json"): string {
	while (!fs.existsSync(path.join(dir, fileToSearch))) {
		const parent = path.dirname(dir);
		if (parent === dir) throw new Error(`No ${fileToSearch} found`);
		dir = parent;
	}
	return dir;
}

export function callUtilFunction(
	functionName: keyof typeof utilFunctions,
	ctx: TranspileContext,
	...params: string[]
) {
	ctx.utilitiesToInsert.set(functionName, utilFunctions[functionName]);
	return `${functionName}(${params.join(", ")})`;
}

export function printNodeAST(node: ts.Node, output: string[] = [], depth = 0, isRoot = true) {
	const name =
		ts.isDeclarationStatement(node) || ts.isExpression(node)
			? (ts.getNameOfDeclaration(node)?.getText() ?? "")
			: "";
	output.push(`${"| ".repeat(depth)}${ts.SyntaxKind[node.kind]} (${node.kind}) ${name}`);
	node.forEachChild((child) => printNodeAST(child, output, depth + 1, false));

	if (isRoot) console.log(output.join("\n"));
}

export const assignmentOperators = new Set<string>([
	"=",
	"??=",
	"||=",
	"-=",
	"+=",
	"*=",
	"/=",
	"%=",
	"**=",
	"<<=",
	">>=",
	">>>=",
]);

export function valueIsBeingAssignedToNode(node: ts.Node): boolean {
	if (ts.hasOnlyExpressionInitializer(node.parent) && node === node.parent.name) return true;

	const assignAncestor = ts.findAncestor(node, (ancestor) => {
		if (
			ancestor.parent &&
			ts.isBinaryExpression(ancestor.parent) &&
			ancestor === ancestor.parent.left
		) {
			const token =
				ts.tokenToString(ancestor.parent.operatorToken.kind) ||
				ancestor.parent.operatorToken.getText();
			return assignmentOperators.has(token);
		}

		return false;
	});

	return !!assignAncestor;
}

export function startNodeTimer(nodeOrName: string | ts.Node, ctx: TranspileContext) {
	// Timings are printed on verbose only
	if (!ctx.options.verbose) return;

	if (typeof nodeOrName !== "string") {
		nodeOrName = `${ts.SyntaxKind[nodeOrName.kind]}`;
	}

	if (!ctx.nodeTimerTimeStamps.has(nodeOrName)) {
		ctx.nodeTimerTimeStamps.set(nodeOrName, []);
	}

	const timeStamps = ctx.nodeTimerTimeStamps.get(nodeOrName)!;
	timeStamps.push(performance.now());
}

export function stopNodeTimer(nodeOrName: string | ts.Node, ctx: TranspileContext) {
	// Timings are printed on verbose only
	if (!ctx.options.verbose) return;

	if (typeof nodeOrName !== "string") {
		nodeOrName = `${ts.SyntaxKind[nodeOrName.kind]}`;
	}

	const timeStamps = ctx.nodeTimerTimeStamps.get(nodeOrName);
	if (!timeStamps?.length) {
		console.error(`There is no start time for '${nodeOrName}' timer`);
		return;
	}

	const startTime = timeStamps.pop()!;

	// This timer was inside another timer with a same name (i.e. nested if, function, etc)
	// To not duplicate the times we return
	if (timeStamps.length) return;

	const timeTaken = performance.now() - startTime;

	const totalTime = ctx.nodeTimings.get(nodeOrName) ?? 0;
	ctx.nodeTimings.set(nodeOrName, totalTime + timeTaken);
}

export function createAnonFunction(
	body: string,
	params: string[],
	ctx: TranspileContext,
	insertToUtils = true,
) {
	// Makes sure that there are at least 3 parameters
	// Don't really remember why we need it like this other than if you call
	// a function in greyscript and you have too many parameters, it throws/chrashes.
	const defaultParams = new Array(3).fill(0).map((_, i) => `param${i}`);

	const nextName = `func_${ctx.anonFunctionsCreated}`; // A unique name
	const paramString = Object.assign(defaultParams, params).join(", ");

	const result = [
		`${nextName} = function(${paramString})`,
		...(body ? [body] : []),
		`end function`,
	].join("\n");

	ctx.anonFunctionsCreated++;
	if (insertToUtils) ctx.utilitiesToInsert.set(nextName, result);

	return { name: nextName, str: result };
}
