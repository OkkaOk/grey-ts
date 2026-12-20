import ts from "typescript";
import { NodeHandler } from "../nodeHandler";
import { handleFunctionBodyAndParams } from "./functions";

function handleClassDeclaration(node: ts.ClassDeclaration | ts.ClassExpression) {
	if (node.modifiers?.some((m) => m.kind === ts.SyntaxKind.DeclareKeyword)) return "";

	let name = node.name ? node.name.text : "anon";
	if (ts.isClassExpression(node)) {
		if (!ts.isVariableDeclaration(node.parent))
			throw "Class expression is only supported as a variable declaration";

		if (node.name) throw `You can't have named class expressions yet (class '${node.name.text}')`;
		name = NodeHandler.handle(node.parent.name);
	}

	const extensions = node.heritageClauses?.filter((h) => h.token === ts.SyntaxKind.ExtendsKeyword);
	let output = `${name} = {}`;
	if (extensions?.length && extensions[0]!.types.length)
		output = `${name} = new ${NodeHandler.handle(extensions[0]!.types[0]!.expression)}`;

	if (ts.isClassExpression(node)) {
		output = output.slice(output.indexOf("=") + 2);
	}

	const declaredNames = new Set<string>();

	let hasConstructor = false;
	for (const member of node.members) {
		if (ts.isFunctionLike(member) && "body" in member && !member.body) continue;

		if (ts.isSemicolonClassElement(member)) continue;

		const isStatic =
			ts.canHaveModifiers(member) &&
			member.modifiers?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword);
		if (member.name) {
			let memberName = NodeHandler.handle(member.name);
			if (isStatic) memberName = `static_${memberName}`;

			if (declaredNames.has(memberName) && !ts.isAccessor(member))
				throw `The transpiled version of class '${name}' has a duplicate member '${memberName}'.`;
			declaredNames.add(memberName);
		}

		if (ts.isConstructorDeclaration(member)) hasConstructor = true;

		output += `\n${name}.${isStatic ? "static_" : ""}${NodeHandler.handle(member)}`;
	}

	if (!hasConstructor && !node.modifiers?.some((m) => m.kind === ts.SyntaxKind.AbstractKeyword))
		output += `\n${name}.constructor = function\n\treturn self\nend function`;

	return output;
}

NodeHandler.register(ts.SyntaxKind.ClassDeclaration, (node: ts.ClassDeclaration) => {
	return handleClassDeclaration(node);
});

NodeHandler.register(ts.SyntaxKind.ClassExpression, (node: ts.ClassExpression) => {
	return handleClassDeclaration(node);
});

NodeHandler.register(ts.SyntaxKind.Constructor, (node: ts.ConstructorDeclaration, ctx) => {
	if (!node.body) return "";

	const func = handleFunctionBodyAndParams(node, ctx);

	if (ctx.parameterProperties.length) {
		const propertiesStr = ctx.parameterProperties.join("\n");
		ctx.parameterProperties.length = 0;

		const lines = func.body.split("\n");
		const superIndex = lines.findIndex((line) => line.includes("super.constructor"));

		if (superIndex !== -1) {
			func.body = `${lines.slice(0, superIndex + 1).join("\n")}\n${propertiesStr}\n${lines.slice(superIndex + 1).join("\n")}`;
		} else {
			func.body = `${propertiesStr}\n${func.body}`;
		}
	}

	let hasReturn = false;

	node.body.forEachChild((c) => {
		if (ts.isReturnStatement(c)) {
			hasReturn = true;
		}
	});

	return [
		`constructor = function${func.params.length ? `(${func.params.join(", ")})` : ""}`,
		...(func.body ? [func.body] : []),
		...(hasReturn ? [] : ["	return self"]),
		`end function`,
	].join("\n");
});

NodeHandler.register(ts.SyntaxKind.GetAccessor, (node: ts.GetAccessorDeclaration, ctx) => {
	if (!node.body) return "";

	const func = handleFunctionBodyAndParams(node, ctx);
	return `${NodeHandler.handle(node.name)} = ${func.functionOutput}`;
});

NodeHandler.register(ts.SyntaxKind.SetAccessor, (node: ts.SetAccessorDeclaration, ctx) => {
	if (!node.body) return "";

	const func = handleFunctionBodyAndParams(node, ctx);
	return `set_${NodeHandler.handle(node.name)} = ${func.functionOutput}`;
});
