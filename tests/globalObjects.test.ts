import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

/**
 * Global objects inject shim preambles (console, Map, Math).
 * Recorded as snapshots — refresh with `bun test -u`.
 */
describe("Global objects", () => {
	test("console.log with multiple args", () => {
		expect(transpileString('console.log("a", "b")')).toMatchSnapshot();
	});

	test("console.clear", () => {
		expect(transpileString("console.clear()")).toMatchSnapshot();
	});

	test("Math.PI", () => {
		expect(transpileString("const pi = Math.PI")).toMatchSnapshot();
	});

	test("new Map", () => {
		expect(transpileString("const map = new Map<string, string>()")).toMatchSnapshot();
	});

	test("new Set", () => {
		expect(transpileString("const set = new Set<string>()")).toMatchSnapshot();
	});
});
