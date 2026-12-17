import ts from "typescript";
import { NodeHandler } from "../nodeHandler";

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

	const labelIf = ts.isLabeledStatement(node.parent)
		? `	if ${node.parent.label.text}Broke then break`
		: "";

	if (!hasOwnContinue(node)) {
		return [
			`${initializer}`,
			`while ${condition}`,
			`	${statement.trimStart()}`,
			...(labelIf ? [labelIf] : []),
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
		...(labelIf ? [labelIf] : []),
		`	${incrementor}`,
		`	${incrementedStateVarName} = 1`,
		`end while`,
	].join("\n");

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

	const labelIf = ts.isLabeledStatement(node.parent)
		? `	if ${node.parent.label.text}Broke then break`
		: "";

	return [
		`for ${varName} in ${objToLoop}`,
		`${NodeHandler.handle(node.statement)}`,
		...(labelIf ? [labelIf] : []),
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
	const labelIf = ts.isLabeledStatement(node.parent)
		? `	if ${node.parent.label.text}Broke then break`
		: "";

	return [
		`for ${varName} in ${objToLoop}.indexes`,
		`${NodeHandler.handle(node.statement)}`,
		...(labelIf ? [labelIf] : []),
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
	const labelIf = ts.isLabeledStatement(node.parent)
		? `	if ${node.parent.label.text}Broke then break`
		: "";

	return [
		`while ${expression}`,
		`	${NodeHandler.handle(node.statement).trimStart()}`,
		...(labelIf ? [labelIf] : []),
		`end while`,
	].join("\n");
});

NodeHandler.register(ts.SyntaxKind.DoStatement, (node: ts.DoStatement) => {
	const expression = NodeHandler.handle(node.expression);
	const labelIf = ts.isLabeledStatement(node.parent)
		? `	if ${node.parent.label.text}Broke then break`
		: "";

	return [
		`did_once = 0`,
		`while not did_once or ${expression}`,
		`	did_once = 1`,
		`	${NodeHandler.handle(node.statement).trimStart()}`,
		...(labelIf ? [labelIf] : []),
		`end while`,
	].join("\n");
});

NodeHandler.register(ts.SyntaxKind.ContinueStatement, (_node: ts.ContinueStatement) => {
	// TODO: handle label
	return "continue";
});

NodeHandler.register(ts.SyntaxKind.BreakStatement, (node: ts.BreakStatement) => {
	if (node.label) {
		if (!ts.isBlock(node.parent))
			throw "A break statement with a label must be in a block (i.e. curly braces)";

		return `${NodeHandler.handle(node.label)}Broke = 1\nbreak`;
	}
	return "break";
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
	return `${NodeHandler.handle(node.label)}Broke = 0\n${NodeHandler.handle(node.statement)}`;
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
