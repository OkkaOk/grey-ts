import ts from "typescript";
import { NodeHandler } from "../nodeHandler";
import { asRef, nodeIsFunctionReference } from "../utils";

NodeHandler.register(ts.SyntaxKind.PropertyAssignment, (node: ts.PropertyAssignment, ctx) => {
	let right = NodeHandler.handle(node.initializer);
	if (nodeIsFunctionReference(node.initializer, ctx)) right = asRef(right);

	if (
		ts.isNumericLiteral(node.name) ||
		ts.isStringLiteral(node.name) ||
		ts.isComputedPropertyName(node.name)
	)
		return `${NodeHandler.handle(node.name)}: ${right}`;

	return `"${NodeHandler.handle(node.name)}": ${right}`;
});

NodeHandler.register(
	ts.SyntaxKind.ShorthandPropertyAssignment,
	(node: ts.ShorthandPropertyAssignment, ctx) => {
		const name = NodeHandler.handle(node.name);
		return `"${name}": ${nodeIsFunctionReference(node.name, ctx) ? asRef(name) : name}`;
	},
);

NodeHandler.register(ts.SyntaxKind.ComputedPropertyName, (node: ts.ComputedPropertyName) => {
	return NodeHandler.handle(node.expression);
});
