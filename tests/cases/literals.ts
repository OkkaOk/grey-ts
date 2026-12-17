import type { TranspileCase } from "./types";

/**
 * Keyword, literal, and type-only constructs with deterministic output.
 * This list IS the coverage — adding a case is one line here.
 */
export const literalCases: TranspileCase[] = [
	{
		name: "undefined becomes null",
		input: "const x = undefined",
		expected: "x = null",
	},
	{
		name: "true becomes 1",
		input: "const x = true",
		expected: "x = 1",
	},
	{
		name: "false becomes 0",
		input: "const x = false",
		expected: "x = 0",
	},
	{
		name: "null stays null",
		input: "const x = null",
		expected: "x = null",
	},
	{
		name: "regular expression literal",
		input: "const re = /hello/",
		expected: 're = "hello"',
	},
	{
		name: "type alias is ignored",
		input: "type Point = { x: number, y: number }",
		expected: "",
	},
	{
		name: "interface is ignored",
		input: "interface Point { x: number }",
		expected: "",
	},
	{
		name: "namespace is ignored",
		input: "namespace MyNs { export const x = 1 }",
		expected: "",
	},
	{
		name: "declare variable is ignored",
		input: "declare const x: number",
		expected: "",
	},
	{
		name: "non-null assertion is unwrapped",
		input: "const x = obj!.prop",
		expected: "x = obj.prop",
	},
	{
		name: "as expression is unwrapped",
		input: "const x = 5 as number",
		expected: "x = 5",
	},
];
