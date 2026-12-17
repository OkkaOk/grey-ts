import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

/**
 * Global objects inject shim preambles (console map, Math helpers).
 * Recorded as snapshots — refresh with `bun test -u`.
 */
describe("Global objects", () => {
	test("console.log with multiple args", () => {
		expect(transpileString('console.log("a", "b")')).toMatchSnapshot();
	});

	test("Math.PI", () => {
		expect(transpileString("const pi = Math.PI")).toMatchSnapshot();
	});

	test("Math.abs", () => {
		expect(transpileString("const v = Math.abs(-5)")).toMatchSnapshot();
	});

	test("Math.ceil", () => {
		expect(transpileString("const v = Math.ceil(1.2)")).toMatchSnapshot();
	});

	test("console.clear", () => {
		expect(transpileString("console.clear()")).toMatchSnapshot();
	});
});
