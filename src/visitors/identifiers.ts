import ts from "typescript";
import { apiNameMap } from "../nameMap";
import { NodeHandler } from "../nodeHandler";
import { globalObjects, type TranspileContext } from "../transpiler";
import { asRef, nodeIsFunctionReference, replaceIdentifier, startNodeTimer, stopNodeTimer, transformString } from "../utils";

export function replaceIdentifierBySymbol(
	text: string,
	symbol: ts.Symbol | undefined,
	ctx: TranspileContext,
): string | undefined {
	if (!symbol) return undefined;
	const fqn = ctx.checkerCaches.fqn(symbol);
	const replacement = apiNameMap[fqn];
	if (!replacement) return undefined;
	// Same trailing-segment guard as replaceIdentifier (prevents "@user_input = @user_input" style bugs):
	const dotIndex = fqn.lastIndexOf(".");
	const strToReplace = dotIndex !== -1 ? fqn.slice(dotIndex + 1) : fqn;
	if (strToReplace !== text) return undefined;
	return replacement;
}

NodeHandler.register(ts.SyntaxKind.Identifier, (node: ts.Identifier, ctx) => {
	let name = node.text;
	if (name === "undefined") return "null"; // No undefined in greyscript

	// This seems to take the bulk of the time
	startNodeTimer("IdentifierGetTypeCall", ctx);
	const type = ctx.checkerCaches.getType(node);
	stopNodeTimer("IdentifierGetTypeCall", ctx);

	startNodeTimer("replaceIdentifier", ctx);
	name = replaceIdentifier(node.text, type, ctx);
	stopNodeTimer("replaceIdentifier", ctx);

	const symbolFullName = type.symbol ? ctx.checkerCaches.fqn(type.symbol) : "";
	if (globalObjects[symbolFullName]) {
		ctx.utilitiesToInsert.set(symbolFullName, globalObjects[symbolFullName]);
	}

	if (
		ctx.namedImports[ctx.currentFilePath] &&
		Object.hasOwn(ctx.namedImports[ctx.currentFilePath]!, name)
	) {
		name = ctx.namedImports[ctx.currentFilePath]![name]!;
	}

	if (Object.hasOwn(ctx.bindingElements, name)) {
		return ctx.bindingElements[name]!;
	}

	if (ts.isCallOrNewExpression(node.parent) && node !== node.parent.expression) {
		// Is inside a call expression and is a function reference
		if (nodeIsFunctionReference(node, ctx)) name = asRef(name);
	}

	return name;
});

NodeHandler.register(ts.SyntaxKind.Parameter, (node: ts.ParameterDeclaration, ctx) => {
	const name = NodeHandler.handle(node.name);

	if (node.modifiers && ts.isConstructorDeclaration(node.parent)) {
		const paramName = name;
		const declaration = `\tself.${paramName} = ${paramName}`;
		ctx.parameterProperties.push(declaration);
	}

	if (!node.initializer) return name;

	const initializer = NodeHandler.handle(node.initializer);

	const initializerType = ctx.checkerCaches.getType(node.initializer);
	if (initializerType.flags === ts.TypeFlags.Object) {
		throw `You can't initialize parameter '${name}' with an Array or an Object as that won't work in GreyScript and it would be null`;
	}

	return `${name} = ${initializer}`;
});

NodeHandler.register(ts.SyntaxKind.NumericLiteral, (node: ts.NumericLiteral) => node.text);
NodeHandler.register(
	ts.SyntaxKind.StringLiteral,
	(node: ts.StringLiteral) => `"${transformString(node.text)}"`,
);
NodeHandler.register(ts.SyntaxKind.NullKeyword, () => "null");
NodeHandler.register(ts.SyntaxKind.UndefinedKeyword, () => "null");
NodeHandler.register(ts.SyntaxKind.FalseKeyword, () => "0");
NodeHandler.register(ts.SyntaxKind.TrueKeyword, () => "1");
NodeHandler.register(ts.SyntaxKind.ThisKeyword, (node: ts.ThisExpression) => {
	const propDeclarationAncestor = ts.findAncestor(node.parent, (n) => ts.isPropertyDeclaration(n));

	// For example in a class we declare
	// myValue = 3;
	// myValue2 = this.myValue * 2;
	// We need to change the 'this' of myValue2's initializer to the class' name as we can't access 'self' in greyscript here
	if (propDeclarationAncestor) {
		if (!propDeclarationAncestor.parent.name)
			throw `Can't handle this 'this' keyword becuase the class doesn't have a name and it's needed for this case`;
		return propDeclarationAncestor.parent.name.text;
	}

	return "self";
});

NodeHandler.register(ts.SyntaxKind.SuperKeyword, (node: ts.SuperExpression) => {
	if (ts.isPropertyAccessExpression(node.parent) || ts.isElementAccessExpression(node.parent))
		return "super";
	return "super.constructor";
});

NodeHandler.register(
	ts.SyntaxKind.RegularExpressionLiteral,
	(node: ts.RegularExpressionLiteral) => {
		const start = node.text.indexOf("/")! + 1;
		const end = node.text.lastIndexOf("/")!;

		const flags = node.text.slice(end + 1);
		if (flags) throw "Regex flags are not supported yet";

		return `"${node.text.slice(start, end).replaceAll('"', '""')}"`;
	},
);
