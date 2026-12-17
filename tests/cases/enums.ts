import type { TranspileCase } from "./types";

/**
 * Enum transforms with deterministic output.
 * This list IS the coverage — adding a case is one line here.
 */
export const enumCases: TranspileCase[] = [
	{
		name: "numeric enum",
		input: "enum Direction { Up, Down }",
		expected: 'Direction = { "Up": 0, 0: "Up", "Down": 1, 1: "Down" }',
	},
	{
		name: "numeric enum with explicit values",
		input: "enum Direction { Up = 1, Down = 2 }",
		expected: 'Direction = { "Up": 1, 1: "Up", "Down": 2, 2: "Down" }',
	},
	{
		name: "string enum",
		input: 'enum Direction { Up = "up", Down = "down" }',
		expected: 'Direction = { "Up": "up", "Down": "down" }',
	},
];
