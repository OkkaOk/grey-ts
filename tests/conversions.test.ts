import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

describe("Type conversions", () => {
	test("String()", () => {
		expect(transpileString("const s = String(42)")).toEqual("s = str(42)");
	});

	test("Number()", () => {
		expect(transpileString('const n = Number("42")')).toEqual('n = str("42").val');
	});

	test("Boolean() with truthy value", () => {
		expect(transpileString("const b = Boolean(1)")).toEqual("b = (not (not 1))");
	});

	test("Boolean() with no args", () => {
		expect(transpileString("const b = Boolean()")).toEqual("b = 0");
	});

	// Prototype helpers and shims inject preambles: snapshots (`bun test -u`).

	test("Number.toFixed injects the number prototype shim", () => {
		expect(transpileString("const fixed = (3.14159).toFixed(2)")).toMatchSnapshot();
	});

	test("Number.toString injects the number prototype shim", () => {
		expect(transpileString("const s = (42).toString()")).toMatchSnapshot();
	});

	test("isType injects the helper", () => {
		expect(transpileString('const t = isType(x, "string")')).toMatchSnapshot();
	});
});
