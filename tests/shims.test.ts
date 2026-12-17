import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

/**
 * Math shims inject a long preamble (the whole Math map plus max/min helpers).
 * Recorded as snapshots instead of inline strings — refresh with `bun test -u`.
 */
describe("Shims", () => {
	test("Math.max", () => {
		expect(transpileString("const myMax = Math.max(6, 2, 8, 3)")).toMatchSnapshot();
	});

	test("Math.min", () => {
		expect(transpileString("const myMin = Math.min(6, 2, 8, 3)")).toMatchSnapshot();
	});

	test("Math.sqrt", () => {
		expect(transpileString("const root = Math.sqrt(16)")).toMatchSnapshot();
	});

	test("Math.floor", () => {
		expect(transpileString("const floored = Math.floor(3.7)")).toMatchSnapshot();
	});
});
