import ts from "typescript";
import { NodeHandler } from "../nodeHandler";
import type { TranspileContext } from "../transpiler";
import { asRef, callUtilFunction, nodeIsFunctionReference, unRef } from "../utils";

interface BindingPatternDeclarations {
	internal: Record<string, string>;
	external?: BindingPatternDeclarations;
}

export function handleBindingPatternDestructuring(
	node: ts.ArrayBindingPattern | ts.ObjectBindingPattern,
	ctx: TranspileContext,
	destructuringFrom: string,
	previousDeclarations?: BindingPatternDeclarations,
) {
	const isArrayBinding = ts.isArrayBindingPattern(node);
	const outDeclarations: BindingPatternDeclarations = {
		internal: {},
	};

	for (let i = 0; i < node.elements.length; i++) {
		const element = node.elements[i]!;

		// Omitted ones can only be in ArrayBindingPatterns
		if (ts.isOmittedExpression(element)) continue;

		const name = ts.isIdentifier(element.name) ? NodeHandler.handle(element.name) : "";
		let property = name;

		if (element.propertyName) {
			property = NodeHandler.handle(element.propertyName);
		}

		if (!ts.isIdentifier(element.name)) {
			const from = isArrayBinding
				? `${destructuringFrom}[${i}]`
				: `${destructuringFrom}.${property}`;
			handleBindingPatternDestructuring(element.name, ctx, from, outDeclarations);
			outDeclarations.internal[property] = "";
			continue;
		}

		if (nodeIsFunctionReference(element.name, ctx)) {
			property = unRef(property);
			destructuringFrom = asRef(destructuringFrom);
		}

		if (element.initializer) {
			const nullishLeft = isArrayBinding
				? callUtilFunction("get_property", ctx, destructuringFrom, `${i}`)
				: callUtilFunction("get_property", ctx, destructuringFrom, `"${property}"`);

			const nullishCoalescing = callUtilFunction(
				"nullish_coalescing_op",
				ctx,
				nullishLeft,
				NodeHandler.handle(element.initializer),
			);

			outDeclarations.internal[name] = nullishCoalescing;
			continue;
		}

		if (element.dotDotDotToken) {
			if (isArrayBinding) {
				outDeclarations.internal[property] = `${destructuringFrom}[${i}:]`;
			} else {
				const keyArray = Object.keys(outDeclarations.internal).map((key) => `"${key}"`);
				outDeclarations.internal[property] = callUtilFunction(
					"object_rest",
					ctx,
					destructuringFrom,
					`[${keyArray.join(", ")}]`,
				);
			}
			break;
		}

		outDeclarations.internal[name] = isArrayBinding
			? `${destructuringFrom}[${i}]`
			: `${destructuringFrom}.${property}`;
	}

	if (previousDeclarations) previousDeclarations.external = outDeclarations;
	return outDeclarations;
}

NodeHandler.register<ts.ArrayBindingPattern>(ts.SyntaxKind.ArrayBindingPattern, (node) => {
	// This is handled elsewhere: VariableDeclaration, ParameterDeclaration
	// BindingElement is handled above in handleBindingPatternDestructuring
	throw `This kind of ObjectBindingPattern is not supported (parent: ${ts.SyntaxKind[node.parent.kind]})`;
});

NodeHandler.register<ts.ObjectBindingPattern>(ts.SyntaxKind.ObjectBindingPattern, (node) => {
	// This is handled elsewhere: VariableDeclaration, ParameterDeclaration
	// BindingElement is handled above in handleBindingPatternDestructuring
	throw `This kind of ObjectBindingPattern is not supported (parent: ${ts.SyntaxKind[node.parent.kind]})`;
});

NodeHandler.register<ts.BindingElement>(ts.SyntaxKind.BindingElement, (node) => {
	// Handled above in handleBindingPatternDestructuring
	// So this should never be called
	throw `This kind of binding element is not supported (parent: ${ts.SyntaxKind[node.parent.kind]})`;
});
