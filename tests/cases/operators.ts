import type { TranspileCase } from "./types";

/**
 * Mechanical operator transforms with deterministic, shim-free output.
 * This list IS the coverage — adding a case is one line here.
 * Cases whose output injects helper functions live in tests/operators.test.ts as snapshots.
 */
export const operatorCases: TranspileCase[] = [
	{
		name: "power",
		input: "const pow = 2 ** 8",
		expected: "pow = 2 ^ 8",
	},
	{
		name: "power assignment",
		input: "let n = 2; n **= 3",
		expected: "n = 2\nn = n ^ 3",
	},
	{
		name: "logical and",
		input: "const result = 1 > 0 && 2 > 1",
		expected: "result = 1 > 0 and 2 > 1",
	},
	{
		name: "bitwise and",
		input: "const r = 5 & 3",
		expected: 'r = bitwise("&", 5, 3)',
	},
	{
		name: "bitwise or",
		input: "const r = 5 | 3",
		expected: 'r = bitwise("|", 5, 3)',
	},
	{
		name: "bitwise xor",
		input: "const r = 5 ^ 3",
		expected: 'r = bitwise("^", 5, 3)',
	},
	{
		name: "bitwise left shift",
		input: "const r = 5 << 2",
		expected: 'r = bitwise("<<", 5, 2)',
	},
	{
		name: "bitwise right shift",
		input: "const r = 5 >> 2",
		expected: 'r = bitwise(">>", 5, 2)',
	},
	{
		name: "bitwise complement",
		input: "const r = ~5",
		expected: 'r = bitwise("~", 5)',
	},
	{
		name: "bitwise shift assignment",
		input: "let r = 5; r <<= 2",
		expected: 'r = 5\nr = bitwise("<<", r, 2)',
	},
	{
		name: "in operator",
		input: 'const found = "key" in obj',
		expected: 'found = obj.hasIndex("key")',
	},
	{
		name: "compound assignment +",
		input: "let n = 5; n += 2",
		expected: "n = 5\nn = n + 2",
	},
	{
		name: "compound assignment -",
		input: "let n = 5; n -= 2",
		expected: "n = 5\nn = n - 2",
	},
	{
		name: "compound assignment *",
		input: "let n = 5; n *= 2",
		expected: "n = 5\nn = n * 2",
	},
	{
		name: "compound assignment /",
		input: "let n = 5; n /= 2",
		expected: "n = 5\nn = n / 2",
	},
	{
		name: "compound assignment %",
		input: "let n = 5; n %= 2",
		expected: "n = 5\nn = n % 2",
	},
	{
		name: "unary plus",
		input: 'const num = +"42"',
		expected: 'num = str("42").val',
	},
	{
		name: "unary not",
		input: "const neg = !flag",
		expected: "neg = not flag",
	},
	{
		name: "double not",
		input: "const truthy = !!flag",
		expected: "truthy = not (not flag)",
	},
	{
		name: "unary negation",
		input: "const neg = -x",
		expected: "neg = -x",
	},
	{
		name: "parenthesized expression",
		input: "const r = (1 + 2) * 3",
		expected: "r = (1 + 2) * 3",
	},
];
