import ts from "typescript";
import { NodeHandler } from "../nodeHandler";
import type { TranspileContext } from "../transpiler";
import {
	asRef,
	callUtilFunction,
	nodeIsFunctionReference,
	unRef,
	valueIsBeingAssignedToNode,
} from "../utils";

function shouldGetSafely(
	node: ts.PropertyAccessExpression | ts.ElementAccessExpression,
	ctx: TranspileContext,
) {
	if (ts.isNonNullExpression(node.parent)) return false;

	// Can't get the function calls to work with get_property
	const callParent = ts.findAncestor(
		node,
		(n) => n.parent && ts.isCallExpression(n.parent) && n.parent.expression === n,
	);
	if (callParent) return false;

	if (ctx.forceSafeAccess) return true;

	if (valueIsBeingAssignedToNode(node)) return false;

	if (ts.isElementAccessExpression(node)) {
		if (ts.isNumericLiteral(node.argumentExpression) && !node.questionDotToken) return false;
		return true;
	}

	const type = ctx.checkerCaches.getType(node);
	if (!type.isUnion()) return !!node.questionDotToken;

	// Check if the node has a nullish type.
	// If not, return false even if there was a questionDot token.
	const hasNullish = type.types.some(
		(t) => t.flags === ts.TypeFlags.Undefined || ts.TypeFlags.Null,
	);
	if (!hasNullish) return false;

	return true;
}

function handleAccessExpression(
	node: ts.PropertyAccessExpression | ts.ElementAccessExpression,
	ctx: TranspileContext,
) {
	const left = NodeHandler.handle(node.expression);
	const right = ts.isPropertyAccessExpression(node)
		? NodeHandler.handle(node.name)
		: NodeHandler.handle(node.argumentExpression);

	// We've imported something like this: import * as lib from "mylib"
	// Next when we use lib.func() we omit the lib. so it becomes func()
	// TODO: improve as this might override something in the scope
	if (ctx.namespaceImports[ctx.currentFilePath]?.has(left)) {
		if (ts.isPropertyAccessChain(node)) return right;

		let cleanRight = right.replace(/^"|"$/g, "");
		if (nodeIsFunctionReference(node, ctx)) cleanRight = asRef(cleanRight);

		return cleanRight;
	}

	const isCall = ts.isCallExpression(node.parent) && node === node.parent.expression;

	// Would be something like fn["toString"] or fn[key].
	// Don't know why anyone would do it, but have to handle it anyway.
	const leftIsFunctionRef = nodeIsFunctionReference(node.expression, ctx);
	if (leftIsFunctionRef) {
		const prefix = isCall ? "" : "@";

		if (ts.isPropertyAccessExpression(node)) {
			return `${prefix}(@${unRef(left)}).${right}`;
		} else if (ts.isStringLiteral(node.argumentExpression)) {
			return `${prefix}(@${left}).${right.slice(1, -1)}`;
		} else {
			if (!prefix) throw "This element access call can't be transpiled to GreyScript.";
			return callUtilFunction("get_property", ctx, `${asRef(left)}`, `${right}`);
		}
	}

	if (shouldGetSafely(node, ctx)) {
		if (ts.isPropertyAccessExpression(node)) {
			return callUtilFunction("get_property", ctx, left, `"${right}"`);
		}
		return callUtilFunction("get_property", ctx, left, `${right}`);
	}

	if (ts.isPropertyAccessExpression(node)) return `${left}.${right}`;

	if (isCall) throw "This element access call can't be transpiled to GreyScript.";

	return `${left}[${right}]`;
}

NodeHandler.register(
	ts.SyntaxKind.PropertyAccessExpression,
	(node: ts.PropertyAccessExpression, ctx) => {
		return handleAccessExpression(node, ctx);
	},
);

NodeHandler.register(
	ts.SyntaxKind.ElementAccessExpression,
	(node: ts.ElementAccessExpression, ctx) => {
		return handleAccessExpression(node, ctx);
	},
);

function handleObjectLiteralExpression(
	node: ts.ObjectLiteralExpression,
	ctx: TranspileContext,
	currObj?: string[],
	outObjects?: string[],
	funcs?: string[],
): string {
	currObj ??= [];
	outObjects ??= [];
	funcs ??= [];

	let objectName = "";

	// Is form: const a = { ... }, a = { ... }, { a: { ... } }
	if (ts.hasOnlyExpressionInitializer(node.parent))
		objectName = NodeHandler.handle(node.parent.name);
	// Is form: a = { ... }
	else if (ts.isBinaryExpression(node.parent) && node === node.parent.right)
		objectName = NodeHandler.handle(node.parent.left);

	function pushObj() {
		if (!currObj?.length) return "";

		const res = currObj.filter((s) => s !== "").join(", ");
		if (res) {
			outObjects?.push(`{ ${res} }`);
		}

		currObj.length = 0;
		return res;
	}

	let hadIdentifierOrArraySpread = false;

	for (const item of node.properties) {
		if (ts.isFunctionLike(item)) {
			funcs.push(NodeHandler.handle(item));
			continue;
		}

		if (ts.isPropertyAssignment(item) && ts.isFunctionLike(item.initializer)) {
			funcs.push(`${NodeHandler.handle(item.name)} = ${NodeHandler.handle(item.initializer)}`);
			continue;
		}

		if (ts.isSpreadAssignment(item)) {
			if (ts.isObjectLiteralExpression(item.expression)) {
				handleObjectLiteralExpression(item.expression, ctx, currObj, outObjects);
				continue;
			}

			if (ts.isIdentifier(item.expression)) {
				pushObj();
				outObjects.push(NodeHandler.handle(item.expression));
				hadIdentifierOrArraySpread = true;
				continue;
			}

			if (ts.isArrayLiteralExpression(item.expression)) {
				pushObj();
				outObjects.push(NodeHandler.handle(item.expression));
				hadIdentifierOrArraySpread = true;
				continue;
			}
			// continue;
		}

		currObj.push(NodeHandler.handle(item));
	}

	if (ts.isSpreadAssignment(node.parent) && ts.isObjectLiteralExpression(node.parent.parent)) {
		return "";
	}

	pushObj();
	if (!outObjects.length) {
		outObjects.push("{}");
	}

	let output = outObjects[0]!;

	// Needs to modified so that array spreads work properly inside the object
	// Like { ...arr } or { ...[1,2,3] }
	if (hadIdentifierOrArraySpread) {
		output = callUtilFunction("assign_objects", ctx, "{}", `[${outObjects.join(", ")}]`);
	} else {
		output = outObjects.join(" + ");
	}

	if (funcs.length) {
		if (ts.isPropertyAssignment(node.parent) || !objectName) {
			const mainNode = ts.findAncestor(
				node.parent,
				(n) => n.parent && (ts.isBlock(n.parent) || ts.isSourceFile(n.parent)),
			);

			// Shouldn't happen
			if (!mainNode) throw "You can't have method declarations inside this object";

			objectName = `_obj${ctx.variableCounter++}`;
			let extra = `${objectName} = {}`;
			extra += `\n${funcs.map((func) => `${objectName}.${func}`).join("\n")}`;

			NodeHandler.addExtraOutput(mainNode, extra, null);
			const objects = [objectName, ...outObjects.filter((o) => o !== "{}")];

			if (hadIdentifierOrArraySpread) {
				return callUtilFunction("assign_objects", ctx, "{}", `[${objects.join(", ")}]`);
			}

			return objects.join(" + ");
		}

		output += `\n${funcs.map((func) => `${objectName}.${func}`).join("\n")}`;
	}

	return output;
}

NodeHandler.register(ts.SyntaxKind.ObjectLiteralExpression, handleObjectLiteralExpression);
