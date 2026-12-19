import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

describe("Arrays", () => {
	// Methods needing injected polyfills: recorded as snapshots (`bun test -u`).
	test("Array.length transforms into len", () => {
		expect(transpileString("const myArrLen = [1,2,3].length")).toMatchSnapshot();
	});

	test("Array.push injects the list.push shim", () => {
		expect(transpileString("const myArr = [1,2,3]; myArr.push(1)")).toMatchSnapshot();
	});

	test("Array.concat injects the list.concat shim", () => {
		expect(transpileString("const myArr = [1,2,3].concat([4,5,6], 7)")).toMatchSnapshot();
	});

	test("Array.push uses push_many with an injected shim", () => {
		expect(transpileString("[1,2,3].push(4,5,6)")).toMatchSnapshot();
	});

	test("Array.push with a single element injects the shim", () => {
		expect(transpileString("const arr=[1,2]; arr.push(1)")).toMatchSnapshot();
	});

	// Callback methods inject an anonymous function definition: snapshots.

	test("Array.filter injects an anonymous callback", () => {
		expect(transpileString("const evens = [1,2,3].filter((x) => x % 2 === 0)")).toMatchSnapshot();
	});

	test("Array.find injects an anonymous callback", () => {
		expect(transpileString("const first = [1,2,3].find((x) => x > 2)")).toMatchSnapshot();
	});

	test("Array.some injects an anonymous callback", () => {
		expect(transpileString("const has = [1,2,3].some((x) => x > 2)")).toMatchSnapshot();
	});

	test("Array.every injects an anonymous callback", () => {
		expect(transpileString("const all = [1,2,3].every((x) => x > 0)")).toMatchSnapshot();
	});
});

describe("Spread", () => {
	test("Array spread", () => {
		const input = [
			"const myArr = [1, 2, 3] as const;",
			"const asd = [1,2,3, ...[4,5,6], 7,8,9, ...myArr, ...[10,11,12,...[13,14,15], ...myArr], 16,17];",
		].join("\n");
		const output = [
			"myArr = [1, 2, 3]",
			"asd = [1, 2, 3, 4, 5, 6, 7, 8, 9] + myArr + [10, 11, 12, 13, 14, 15] + myArr + [16, 17]",
		].join("\n");
		expect(transpileString(input)).toEqual(output);
	});

	test("Array literal spread in function call", () => {
		expect(transpileString("const result = Math.max(...[1, 2, 3, 4, 5])")).toMatchSnapshot();
	});

	test("Array variable spread in function call", () => {
		const input = [
			"const myArr = [1,2,3]",
			"const result = Math.max(...myArr, 4, 5, ...myArr)",
		].join("\n");
		expect(transpileString(input)).toMatchSnapshot();
	});
});
