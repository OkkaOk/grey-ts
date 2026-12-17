import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";
import { operatorCases } from "./cases/operators";

describe("Operators", () => {
	for (const c of operatorCases) {
		test(c.name, () => expect(transpileString(c.input)).toEqual(c.expected));
	}

	// The following inject helper functions, so their full output is recorded as
	// snapshots instead of inline strings. Refresh with `bun test -u`.

	test("logical or injects the or_op helper", () => {
		expect(transpileString("const result = 1 > 2 || 2 > 1")).toMatchSnapshot();
	});

	test("nullish coalescing injects the helper", () => {
		expect(transpileString('const val = maybe ?? "fallback"')).toMatchSnapshot();
	});

	test("nullish coalescing assignment injects the helper", () => {
		expect(transpileString("let maybe; maybe ??= 5")).toMatchSnapshot();
	});

	test("instanceof Array becomes isa list", () => {
		expect(
			transpileString("const x = [1,2,3]; const isArr = x instanceof Array"),
		).toMatchSnapshot();
	});
});
