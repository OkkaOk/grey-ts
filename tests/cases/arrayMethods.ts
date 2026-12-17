import type { TranspileCase } from "./types";

/**
 * Array method calls that pass through (or get renamed) without injecting
 * shim functions. Methods that need an injected polyfill (push, filter, map,
 * ...) are covered as snapshots in tests/arrays.test.ts instead.
 */
export const arrayMethodCases: TranspileCase[] = [
	{
		name: "Array.length property",
		input: "const arrlen = [1,2].length",
		expected: "arrlen = [1, 2].len",
	},
	{
		name: "Array.unshift",
		input: "arr.unshift(1)",
		expected: "arr.unshift(1)",
	},
	{
		name: "Array.includes",
		input: "const has = arr.includes(1)",
		expected: "has = arr.includes(1)",
	},
	{
		name: "Array.reverse call becomes property access",
		input: "arr.reverse()",
		expected: "arr.reverse",
	},
	{
		name: "Array.toString call becomes property access",
		input: "const s = arr.toString()",
		expected: "s = arr.toString",
	},
];
