/** biome-ignore-all lint/suspicious/noTemplateCurlyInString: Complains about string tests otherwise */

import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

describe("Functions", () => {
	test("userInput", () => {
		expect(
			transpileString(`
				const oldUserInput = userInput;
				userInput = (msg = "", isPassword = false, anyKey = false, addToHist = false) => oldUserInput(msg, isPassword, anyKey);
			`).replaceAll("\t", ""),
		).toEqual(
			`\
				oldUserInput = @user_input
				@user_input = function(msg = "", isPassword = 0, anyKey = 0, addToHist = 0)
					return oldUserInput(msg, isPassword, anyKey)
				end function\
			`.replaceAll("\t", ""),
		);
	});

	test("Function declaration", () => {
		expect(transpileString("function greet(name) { return `Hello, ${name}!` }")).toEqual(
			'greet = function(name)\n\treturn "Hello, " + name + "!"\nend function',
		);
	});

	test("Arrow function as variable", () => {
		expect(transpileString("const greet = (name) => `Hello, ${name}!`")).toEqual(
			'greet = function(name)\n\treturn "Hello, " + name + "!"\nend function',
		);
	});

	test("Arrow function with expression body", () => {
		expect(transpileString("const double = (x) => x * 2")).toEqual(
			"double = function(x)\n\treturn x * 2\nend function",
		);
	});

	test("Function expression", () => {
		expect(transpileString("const greet = function(name) { return `Hello, ${name}!` }")).toEqual(
			'greet = function(name)\n\treturn "Hello, " + name + "!"\nend function',
		);
	});

	test("Function passed as argument (function reference)", () => {
		expect(transpileString("const apply = (fn, val) => fn(val); apply(double, 5)")).toEqual(
			"apply = function(fn, val)\n\treturn fn(val)\nend function\napply(double, 5)",
		);
	});

	test("Function with default parameters", () => {
		expect(transpileString('function greet(name = "world") { return `Hello, ${name}!` }')).toEqual(
			'greet = function(name = "world")\n\treturn "Hello, " + name + "!"\nend function',
		);
	});

	test("Function with optional parameters", () => {
		expect(transpileString("function greet(name?: string) { return name }")).toEqual(
			"greet = function(name)\n\treturn name\nend function",
		);
	});

	test("Function with rest parameters", () => {
		expect(
			transpileString(
				"function sum(...nums) { let t = 0; for (const n of nums) t += n; return t }",
			),
		).toEqual(
			"sum = function(nums)\n\tt = 0\n\tfor n in nums\n\tt = t + n\n\tend for\n\treturn t\nend function",
		);
	});

	test("Nested function declarations", () => {
		expect(
			transpileString("function outer() { function inner() { return 1 } return inner() }"),
		).toEqual(
			"outer = function\n\tinner = function\n\t\treturn 1\n\tend function\n\treturn inner\nend function",
		);
	});

	test("Arrow function passed to array method", () => {
		expect(transpileString("const doubled = [1,2,3].map((x) => x * 2)")).toMatchSnapshot();
	});

	test("Function.toString", () => {
		expect(transpileString("const fn = function() {}; const s = fn.toString()")).toMatchSnapshot();
	});

	test("One line conditional with function calls", () => {
		expect(transpileString('time() < 5 ? cd("/yes") : cd("/no")')).toMatchSnapshot();
	});
});
