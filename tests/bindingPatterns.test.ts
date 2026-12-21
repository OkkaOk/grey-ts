import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

describe("Binding patterns", () => {
	test("Array destructuring in parameters", () => {
		expect(transpileString("function test([a, b]) { return a + b }")).toMatchSnapshot();
	});

	test("Array destructuring with omitted element", () => {
		expect(transpileString("function test([a, , c]) { return a + c }")).toMatchSnapshot();
	});

	test("Array destructuring variable declaration", () => {
		expect(transpileString("const arr = [1,2,3,4]; const [a,,b,...c] = arr;")).toMatchSnapshot();
	});

	test("Recursive array destructuring", () => {
		const input =
			"const arr = [7, 'hello', [0, 'world']] as const; const [a=2, b, [c=11, d, e=3, f=2]] = arr;";
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("Object destructuring with array destructuring", () => {
		const input =
			"const obj = { a: 2, b: [1, undefined, 'hello'] } as const; const { a, b: [first, second = 3, third] } = obj;";
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("Object destructuring with function references", () => {
		expect(
			transpileString(`
				const obj = { key1: { inner: { deep: console.log } }, key2: console.clear };
				const { key1: { inner: { deep } }, key2 } = obj;`),
		).toMatchSnapshot();
	});

	test("Object destructuring variable declaration", () => {
		expect(
			transpileString(
				"const myObj = { a: 1, b: 2, c: 3, d: 4 }; const { a, b, c: newName } = myObj;",
			),
		).toMatchSnapshot();
	});

	test("Object destructuring variable declaration with inner object", () => {
		expect(
			transpileString(
				"const myObj = { a: 1, b: { inner: 5 } }; const { a, b: { inner: renamedInner = 10 } } = myObj;",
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

	test("ObjectBindingPattern as parameter with inner object", () => {
		const input = `
		type User = { age: number, name: string, money: { cash: number, bank: number } };
		function process({ age: realAge, name, money: { cash, bank } }: User) { 
			console.log(realAge, name, cash, bank); 
		}`;
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("ObjectBindingPattern and ArrayBindingPattern as parameter", () => {
		const input = `
		type User = { age: number, name: string, money: { cash: number, bank: number } };
		function process({ age, name }: User, [age2, name2]: [number, string]) { 
			console.log(age, name); console.log(age2, name2)
		}`;
		expect(transpileString(input)).toMatchSnapshot();
	});
});
