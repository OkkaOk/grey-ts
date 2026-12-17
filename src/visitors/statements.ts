import ts from "typescript";
import { NodeHandler } from "../nodeHandler";

/** Is this one of the loop statements we transpile into a GreyScript loop? */
function isSupportedLoop(node: ts.Node): boolean {
	return (
		ts.isForStatement(node) ||
		ts.isForOfStatement(node) ||
		ts.isForInStatement(node) ||
		ts.isWhileStatement(node) ||
		ts.isDoStatement(node)
	);
}

/**
 * Is there a labeled 'break' or 'continue' with `labelText` inside `node` that sits at least
 * `minLoopsBetween` loops deep? Used to decide whether a loop's body can actually leave a jump
 * targeting an enclosing label set somewhere under it.
 */
function hasLabeledJumpUnder(
	node: ts.Node,
	labelText: string,
	jumpKind: "break" | "continue",
	minLoopsBetween: number,
): boolean {
	let found = false;

	const visit = (n: ts.Node, loopsBetween: number) => {
		if (found || n === node) return;
		// Labels can't be reached inside nested functions
		if (ts.isFunctionLike(n)) return;

		const depth = isSupportedLoop(n) ? loopsBetween + 1 : loopsBetween;

		let label: ts.Identifier | undefined;
		if (jumpKind === "break" && ts.isBreakStatement(n)) label = n.label;
		else if (jumpKind === "continue" && ts.isContinueStatement(n)) label = n.label;

		if (label?.text === labelText && depth >= minLoopsBetween) {
			found = true;
			return;
		}

		n.forEachChild((child) => visit(child, depth));
	};

	node.forEachChild((child) => visit(child, 0));
	return found;
}

/**
 * The lines every enclosing labeled statement needs inside a loop's iteration region.
 *
 * Labeled 'break'/'continue' compile to setting '<label>Broke'/'<label>Continued = 1' followed by a
 * plain 'break', which only exits the innermost GreyScript loop. Every loop between such a statement
 * and its target therefore has to watch the label's flag: when a jump sets it somewhere nested under
 * the loop, the loop exits one level itself so the exits cascade up toward the target. The directly
 * labeled statement instead always checks for a plain break and resets the continue flag each
 * iteration (so a stale flag can't fire nested loops' checks on later iterations).
 */
function getEnclosingLabelLines(node: ts.Node): string[] {
	const lines: string[] = [];

	let current: ts.Node | undefined = node.parent;
	let iterationsCrossed = 0;

	while (current && !ts.isFunctionLike(current)) {
		if (isSupportedLoop(current)) iterationsCrossed++;

		if (!ts.isLabeledStatement(current)) {
			current = current.parent;
			continue;
		}

		const labelName = NodeHandler.handle(current.label);

		if (iterationsCrossed === 0) {
			lines.push(`	if ${labelName}Broke then break`);
			if (hasLabeledJumpUnder(node, current.label.text, "continue", 1)) {
				lines.push(`	${labelName}Continued = 0`);
			}
		} else {
			if (hasLabeledJumpUnder(node, current.label.text, "break", 1)) {
				lines.push(`	if ${labelName}Broke then break`);
			}
			if (hasLabeledJumpUnder(node, current.label.text, "continue", 1)) {
				lines.push(`	if ${labelName}Continued then break`);
			}
		}

		current = current.parent;
	}

	return lines;
}

NodeHandler.register(ts.SyntaxKind.ForStatement, (node: ts.ForStatement, ctx) => {
	if (!node.condition || !node.initializer || !node.incrementor) {
		throw "Can't transpile this type of for loop.";
	}

	const initializer = NodeHandler.handle(node.initializer);
	const condition = NodeHandler.handle(node.condition);
	const incrementor = NodeHandler.handle(node.incrementor);
	const statement = NodeHandler.handle(node.statement);

	function hasOwnContinue(node: ts.Node): boolean {
		let found = false;
		const visit = (n: ts.Node) => {
			if (found || n === node) return;
			// Stop at boundaries where `continue` belongs to something else
			if (ts.isFunctionLike(n)) return; // closures get their own semantics anyway
			if (n !== node && ts.isIterationStatement(n, true)) return; // nested loop: its continue is its own
			if (ts.isContinueStatement(n)) {
				found = true;
				return;
			}
			n.forEachChild(visit);
		};
		node.forEachChild(visit);
		return found;
	}

	const labelLines = getEnclosingLabelLines(node);

	if (!hasOwnContinue(node)) {
		return [
			`${initializer}`,
			`while ${condition}`,
			`	${statement.trimStart()}`,
			...labelLines,
			`	${incrementor}`,
			`end while`,
		].join("\n");
	}

	const incrementedStateVarName = `state_${ctx.stateCounter}`;

	const output = [
		`${incrementedStateVarName} = 1`,
		`${initializer}`,
		`while ${condition}`,
		`	if not ${incrementedStateVarName} then`,
		`		${incrementor}`,
		`		if not ${condition} then break`,
		`	end if`,
		`	${incrementedStateVarName} = 0`,
		`	${statement.trimStart()}`,
		...labelLines,
		`	${incrementor}`,
		`	${incrementedStateVarName} = 1`,
		`end while`,
	].join("\n");

	ctx.stateCounter++;

	return output;
});

NodeHandler.register(ts.SyntaxKind.ForOfStatement, (node: ts.ForOfStatement) => {
	if (!ts.isVariableDeclarationList(node.initializer)) {
		throw `Can't handle this 'for of' statement as '${NodeHandler.handle(node.initializer)}' is not initialized there`;
	}

	if (node.initializer.declarations.length > 1) {
		throw "Can't have more than 1 variable declarations in a 'for of' statement";
	}

	const varName = NodeHandler.handle(node.initializer.declarations[0]!.name);
	const objToLoop = NodeHandler.handle(node.expression);

	const labelLines = getEnclosingLabelLines(node);

	return [
		`for ${varName} in ${objToLoop}`,
		`${NodeHandler.handle(node.statement)}`,
		...labelLines,
		`end for`,
	].join("\n");
});

NodeHandler.register(ts.SyntaxKind.ForInStatement, (node: ts.ForInStatement) => {
	if (!ts.isVariableDeclarationList(node.initializer)) {
		throw `Can't handle this 'for in' statement as '${NodeHandler.handle(node.initializer)}' is not initialized there`;
	}

	if (node.initializer.declarations.length > 1) {
		throw "Can't have more than 1 variable declarations in a 'for in' statement";
	}

	const varName = NodeHandler.handle(node.initializer.declarations[0]!.name);
	const objToLoop = NodeHandler.handle(node.expression);
	const labelLines = getEnclosingLabelLines(node);

	return [
		`for ${varName} in ${objToLoop}.indexes`,
		`${NodeHandler.handle(node.statement)}`,
		...labelLines,
		`end for`,
	].join("\n");
});

NodeHandler.register(ts.SyntaxKind.IfStatement, (node: ts.IfStatement) => {
	const condition = NodeHandler.handle(node.expression);
	const thenStatement = NodeHandler.handle(node.thenStatement);

	if (
		!ts.isBlock(node.thenStatement) &&
		!ts.isIfStatement(node.thenStatement) &&
		!ts.isIfStatement(node.parent)
	) {
		if (!node.elseStatement) return `if ${condition} then ${thenStatement}`;
		else if (!ts.isBlock(node.elseStatement) && !ts.isIfStatement(node.elseStatement))
			return `if ${condition} then ${thenStatement} else ${NodeHandler.handle(node.elseStatement)}`;
	}

	let output = `if ${condition} then\n\t${thenStatement.trimStart()}`;

	if (node.elseStatement) {
		if (ts.isIfStatement(node.elseStatement)) {
			output += `\nelse ${NodeHandler.handle(node.elseStatement)}`;
			return output;
		} else {
			output += `\nelse\n\t${NodeHandler.handle(node.elseStatement).trimStart()}`;
		}
	}

	output += "\nend if";

	return output;
});

NodeHandler.register(ts.SyntaxKind.WhileStatement, (node: ts.WhileStatement) => {
	const expression = NodeHandler.handle(node.expression);
	const labelLines = getEnclosingLabelLines(node);

	return [
		`while ${expression}`,
		`	${NodeHandler.handle(node.statement).trimStart()}`,
		...labelLines,
		`end while`,
	].join("\n");
});

NodeHandler.register(ts.SyntaxKind.DoStatement, (node: ts.DoStatement) => {
	const expression = NodeHandler.handle(node.expression);
	const labelLines = getEnclosingLabelLines(node);

	return [
		`did_once = 0`,
		`while not did_once or ${expression}`,
		`	did_once = 1`,
		`	${NodeHandler.handle(node.statement).trimStart()}`,
		...labelLines,
		`end while`,
	].join("\n");
});

NodeHandler.register(ts.SyntaxKind.ContinueStatement, (node: ts.ContinueStatement) => {
	if (!node.label) return "continue";

	if (!ts.isBlock(node.parent))
		throw "A continue statement with a label must be in a block (i.e. curly braces)";

	const labelName = NodeHandler.handle(node.label);

	let current: ts.Node | undefined = node.parent;
	let iterationsCrossed = 0;

	// Find the nearest enclosing labeled statement with a matching label, counting how many loops sit
	// between this statement and it. When only the target loop itself is in between, GreyScript's native
	// 'continue' already does exactly what we need (the for-loop state machine runs the incrementor).
	// Otherwise we have to cascade out through every intermediate loop via the continue flag instead.
	while (current) {
		if (ts.isFunctionLike(current)) break;
		if (isSupportedLoop(current)) iterationsCrossed++;

		if (ts.isLabeledStatement(current) && current.label.text === node.label.text) {
			return iterationsCrossed <= 1 ? "continue" : `${labelName}Continued = 1\nbreak`;
		}

		current = current.parent;
	}

	throw `Couldn't find the enclosing labeled statement '${node.label.text}' for this 'continue'`;
});

NodeHandler.register(ts.SyntaxKind.BreakStatement, (node: ts.BreakStatement) => {
	if (!node.label) return "break";

	if (!ts.isBlock(node.parent))
		throw "A break statement with a label must be in a block (i.e. curly braces)";

	return `${NodeHandler.handle(node.label)}Broke = 1\nbreak`;
});

NodeHandler.register(ts.SyntaxKind.ReturnStatement, (node: ts.ReturnStatement) => {
	if (!node.expression) {
		// We're inside a constructor, but not inside an inner function
		if (
			ts.findAncestor(node, (n) => ts.isConstructorDeclaration(n)) &&
			!ts.findAncestor(node, (n) => ts.isFunctionLike(n) && !ts.isConstructorDeclaration(n))
		) {
			return "return self";
		}

		return "return";
	}

	return `return ${NodeHandler.handle(node.expression)}`;
});

NodeHandler.register<ts.LabeledStatement>(ts.SyntaxKind.LabeledStatement, (node) => {
	const labelName = NodeHandler.handle(node.label);

	const lines = [`${labelName}Broke = 0`];
	// Only declare the continue flag when a labeled 'continue' nested at least one loop deep can set it
	if (hasLabeledJumpUnder(node.statement, node.label.text, "continue", 1)) {
		lines.push(`${labelName}Continued = 0`);
	}

	return [...lines, NodeHandler.handle(node.statement)].join("\n");
});

// TODO: Try to figure out these 3 sometime
NodeHandler.register<ts.TryStatement>(ts.SyntaxKind.TryStatement, () => {
	throw "Try/Catch statements are currently not supported";
});

NodeHandler.register<ts.ThrowStatement>(ts.SyntaxKind.ThrowStatement, () => {
	throw "Throw statements are currently not supported";
});

NodeHandler.register<ts.SwitchStatement>(ts.SyntaxKind.SwitchStatement, () => {
	throw "Switch statements are currently not supported";
});
