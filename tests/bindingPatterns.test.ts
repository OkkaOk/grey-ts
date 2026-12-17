import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

describe("Binding patterns", () => {
	test("Array destructuring in parameters", () => {
		expect(transpileString("function test([a, b]) { return a + b }")).toEqual(
			"test = function(_arr)\n\treturn _arr[0] + _arr[1]\nend function",
		);
	});

	test("Array destructuring with omitted element", () => {
		expect(transpileString("function test([a, , c]) { return a + c }")).toEqual(
			"test = function(_arr)\n\treturn _arr[0] + _arr[2]\nend function",
		);
	});

	test("Array destructuring variable declaration", () => {
		expect(transpileString("const arr = [1,2,3,4]; const [a,,b,...c] = arr;")).toMatchSnapshot();
	});

	test("Object destructuring variable declaration", () => {
		expect(
			transpileString(
				"const myObj = { a: 1, b: 2, c: 3, d: 4 }; const { a, b, c: newName } = myObj;",
			),
		).toMatchSnapshot();
	});

	test("ArrayBindingPattern as parameter", () => {
		const input =
			"function process([first, second, ...rest]: [string, number, number, number]) { console.log(first, second, rest); }";
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("ObjectBindingPattern as parameter", () => {
		const input =
			"function process({ age: realAge, address, name }: { age: number, address: string, name: string }) { console.log(realAge, address, name); }";
		expect(transpileString(input)).toMatchSnapshot();
	});
});
