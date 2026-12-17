/** biome-ignore-all lint/suspicious/noTemplateCurlyInString: Complains about string tests otherwise */

import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

describe("Strings", () => {
	test("Template literal", () => {
		expect(transpileString("const greeting = `Hello, ${name}!`")).toEqual(
			'greeting = "Hello, " + name + "!"',
		);
	});

	test("Template literal with no substitutions", () => {
		expect(transpileString("const greeting = `Hello!`")).toEqual('greeting = "Hello!"');
	});

	test("Template literal with multiple spans", () => {
		expect(transpileString("const greeting = `a ${x} b ${y} c`")).toEqual(
			'greeting = "a " + x + " b " + y + " c"',
		);
	});

	test("Template literal with binary expression inside span", () => {
		expect(transpileString("const greeting = `Sum: ${a + b}`")).toEqual(
			'greeting = "Sum: " + str(a + b)',
		);
	});

	test("String property names", () => {
		expect(transpileString('const str = "hello"; const len = str.length')).toEqual(
			'str = "hello"\nlen = str.len',
		);
	});

	test("String method calls", () => {
		expect(transpileString('const upper = "hello".toUpperCase()')).toEqual('upper = "hello".upper');
		expect(transpileString('const lower = "HELLO".toLowerCase()')).toEqual('lower = "HELLO".lower');
		expect(transpileString('const int = "42".toInt()')).toEqual('int = "42".to_int');
		expect(transpileString('const match = "hello".isMatch("ell")')).toEqual(
			'match = "hello".is_match("ell")',
		);
	});

	test("String escape sequences", () => {
		expect(transpileString('const s = "a\\"b"')).toEqual('s = "a""b"');
	});

	test("String with newline escape", () => {
		expect(transpileString('const s = "line1\\nline2"')).toEqual('s = "line1\\nline2"');
	});

	test("String concatenation", () => {
		expect(transpileString('const s = "hello" + " " + "world"')).toEqual(
			's = "hello" + " " + "world"',
		);
	});

	test("String.length via property access", () => {
		expect(transpileString('const len = "hello".length')).toEqual('len = "hello".len');
	});

	// Methods needing injected string prototypes: recorded as snapshots
	// (`bun test -u`), including the exact shim preamble they produce.

	test("String.startsWith injects the prototype shim", () => {
		expect(transpileString('const starts = "hello".startsWith("he")')).toMatchSnapshot();
	});

	test("String.endsWith injects the prototype shim", () => {
		expect(transpileString('const ends = "hello".endsWith("lo")')).toMatchSnapshot();
	});

	test("String.repeat injects repeatSelf", () => {
		expect(transpileString('const rep = "ab".repeat(3)')).toMatchSnapshot();
	});

	test("String.includes injects the prototype shim", () => {
		expect(transpileString('const has = "hello".includes("ell")')).toMatchSnapshot();
	});

	test("String.trimStart injects the prototype shim", () => {
		expect(transpileString('const trimmed = "  hi".trimStart()')).toMatchSnapshot();
	});

	test("String.trimEnd injects the prototype shim", () => {
		expect(transpileString('const trimmed = "hi  ".trimEnd()')).toMatchSnapshot();
	});

	test("String prototype modification", () => {
		expect(
			transpileString("String.prototype.bold = function () { return `<b>${this}</b>`; };"),
		).toMatchSnapshot();
	});
});
