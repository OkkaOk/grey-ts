import type ts from "typescript";

export function createCheckerCaches(checker: ts.TypeChecker) {
	return {
		typeAtLocation: new WeakMap<ts.Node, ts.Type>(),
		symbolAtLocation: new WeakMap<ts.Node, ts.Symbol | undefined>(),
		fullyQualifiedName: new Map<ts.Symbol, string>(),
		isFunctionReference: new WeakMap<ts.Node, boolean>(),
		resolvedSignatures: new WeakMap<ts.Node, ts.Signature | undefined>(),
		targetNames: new WeakMap<ts.Symbol, string | undefined>(),

		getType(node: ts.Node) {
			let type = this.typeAtLocation.get(node);
			if (!type) {
				type = checker.getTypeAtLocation(node);
				this.typeAtLocation.set(node, type);
			}
			return type;
		},
		getSymbol(node: ts.Node) {
			if (this.symbolAtLocation.has(node)) {
				return this.symbolAtLocation.get(node);
			}

			const symbol = checker.getSymbolAtLocation(node);
			this.symbolAtLocation.set(node, symbol);
			return symbol;
		},
		fqn(symbol: ts.Symbol) {
			let name = this.fullyQualifiedName.get(symbol);
			if (!name) {
				name = checker.getFullyQualifiedName(symbol);
				this.fullyQualifiedName.set(symbol, name);
			}
			return name;
		},
		getResolvedSignature(node: ts.CallExpression | ts.NewExpression) {
			if (this.resolvedSignatures.has(node)) {
				return this.resolvedSignatures.get(node);
			}

			const signature = checker.getResolvedSignature(node);
			this.resolvedSignatures.set(node, signature);
			return signature;
		},
		getTargetName(symbol: ts.Symbol) {
			if (this.targetNames.has(symbol)) {
				return this.targetNames.get(symbol);
			}

			const targetNameTag = symbol.getJsDocTags(checker).find((tag) => tag.name === "targetName");
			if (!targetNameTag) {
				this.targetNames.set(symbol, undefined);
				return undefined;
			}

			const targetName = targetNameTag.text?.map((part) => part.text).join("");
			this.targetNames.set(symbol, targetName);
			return targetName;
		},
	};
}
