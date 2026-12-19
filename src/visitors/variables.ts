import ts from "typescript";
import { NodeHandler } from "../nodeHandler";
import type { TranspileContext } from "../transpiler";
import { asRef, callUtilFunction, nodeIsFunctionReference } from "../utils";

function handleVariableDeclaration(
	node: ts.VariableDeclaration | ts.PropertyDeclaration,
	ctx: TranspileContext,
): string {
	let right = node.initializer ? NodeHandler.handle(node.initializer) || "null" : "null";
	if (right !== "null" && nodeIsFunctionReference(node.initializer!, ctx)) {
		right = asRef(right);
	}

	if (ts.isArrayBindingPattern(node.name)) {
		const pattern = node.name;

		const outDeclarations: string[] = [];
		for (let i = 0; i < pattern.elements.length; i++) {
			const element = pattern.elements[i]!;
			if (ts.isOmittedExpression(element)) continue;

			const name = NodeHandler.handle(element);
			if (!name || name === "null") continue;

			if (element.dotDotDotToken) {
				outDeclarations.push(`${name} = ${right}[${i}:]`);
				continue;
			}

			outDeclarations.push(`${name} = ${right}[${i}]`);
		}

		return outDeclarations.join("\n");
	} else if (ts.isObjectBindingPattern(node.name)) {
		const pattern = node.name;

		const outDeclarations: Record<string, string> = {};
		for (let i = 0; i < pattern.elements.length; i++) {
			const element = pattern.elements[i]!;

			const name = NodeHandler.handle(element);
			if (!name || name === "null") continue;

			if (element.propertyName) {
				const propertyName = NodeHandler.handle(element.propertyName);
				outDeclarations[name] = `${right}.${propertyName}`;
				continue;
			}

			if (element.dotDotDotToken) {
				const keyArray = Object.keys(outDeclarations).map((key) => `"${key}"`);
				outDeclarations[name] = callUtilFunction(
					"object_rest",
					ctx,
					right,
					`[${keyArray.join(", ")}]`,
				);
				break;
			}

			outDeclarations[name] = `${right}.${name}`;
		}

		return Object.entries(outDeclarations)
			.map(([name, value]) => `${name} = ${value}`)
			.join("\n");
	}

	const left = NodeHandler.handle(node.name);
	const initializerType = node.initializer
		? ctx.checkerCaches.getType(node.initializer)
		: undefined;

	if (
		ts.isPropertyDeclaration(node) &&
		initializerType?.flags === ts.TypeFlags.Object &&
		!node.modifiers?.some((mod) => mod.kind === ts.SyntaxKind.StaticKeyword) &&
		!ts.isFunctionLike(node.initializer)
	) {
		console.warn(
			`You shouldn't initialize '${left}' with an Array or an Object because in GreyScript, every instantiation refers to the same '${left}' variable.\nInitialize them in the constructor instead`,
		);
	}

	return `${left} = ${right}`;
}

NodeHandler.register(
	ts.SyntaxKind.VariableDeclarationList,
	(node: ts.VariableDeclarationList, ctx) => {
		return node.declarations.map((decl) => handleVariableDeclaration(decl, ctx)).join("\n");
	},
);

NodeHandler.register(ts.SyntaxKind.VariableStatement, (node: ts.VariableStatement) => {
	if (node.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.DeclareKeyword)) return "";

	return NodeHandler.handle(node.declarationList);
});

NodeHandler.register(ts.SyntaxKind.VariableDeclaration, handleVariableDeclaration);
NodeHandler.register(ts.SyntaxKind.PropertyDeclaration, handleVariableDeclaration);

NodeHandler.register<ts.EnumDeclaration>(ts.SyntaxKind.EnumDeclaration, (node, ctx) => {
	const members: string[] = [];

	function addMember(name: string, initializer: string) {
		members.push(`${name}: ${initializer}`);

		if (Number.isNaN(+initializer)) return;

		members.push(`${initializer}: ${name}`);
	}

	node.members.forEach((member, index) => {
		let name = NodeHandler.handle(member.name);
		if (!ts.isStringLiteral(member.name)) name = `"${name}"`;

		if (member.initializer) {
			addMember(name, NodeHandler.handle(member.initializer));
			return;
		}

		const type = ctx.checkerCaches.getType(member);
		if ("value" in type) {
			addMember(name, String(type.value));
			return;
		}

		addMember(name, index.toString());
	});

	return `${node.name.text} = { ${members.join(", ")} }`;
});
