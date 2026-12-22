import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

describe("Objects", () => {
	test("Object literal", () => {
		expect(transpileString('const obj = { a: 1, b: "two" }')).toEqual(
			'obj = { "a": 1, "b": "two" }',
		);
	});

	test("Object with method", () => {
		expect(transpileString('const obj = { greet() { return "hi" } }')).toEqual(
			'obj = {}\nobj.greet = function\n\treturn "hi"\nend function',
		);
	});

	test("Object with shorthand property", () => {
		expect(transpileString("const a = 1; const obj = { a }")).toEqual('a = 1\nobj = { "a": a }');
	});

	test("Object with computed property", () => {
		expect(transpileString('const key = "x"; const obj = { [key]: 1 }')).toEqual(
			'key = "x"\nobj = { key: 1 }',
		);
	});

	test("delete PropertyAccess", () => {
		expect(transpileString("delete obj.key")).toEqual('obj.remove("key")');
	});

	test("delete ElementAccess", () => {
		expect(transpileString('delete obj["key"]')).toEqual('obj.remove("key")');
	});

	test("Object.keys", () => {
		expect(transpileString("const keys = Object.keys(obj)")).toMatchSnapshot();
	});

	test("Object.values", () => {
		expect(transpileString("const values = Object.values(obj)")).toMatchSnapshot();
	});

	test("Object.hasOwn", () => {
		expect(transpileString('const has = Object.hasOwn(obj, "key")')).toMatchSnapshot();
	});

	test("Object.size", () => {
		expect(transpileString("const size = Object.size(obj)")).toMatchSnapshot();
	});

	test("Object.indexOf", () => {
		expect(transpileString("const idx = Object.indexOf(obj, 42)")).toMatchSnapshot();
	});

	test("Object.remove", () => {
		expect(transpileString('Object.remove(obj, "key")')).toMatchSnapshot();
	});

	test("Object.shift", () => {
		expect(transpileString("const first = Object.shift(obj)")).toMatchSnapshot();
	});

	test("Object with spread", () => {
		expect(
			transpileString("const base = { a: 1 }; const obj = { ...base, b: 2 }"),
		).toMatchSnapshot();
	});

	test("Object with spread of array literal", () => {
		expect(transpileString("const obj = { ...[1,2], b: 3, c: 4, ...[3, 4] }")).toMatchSnapshot();
	});

	test("Object.assign injects the assign_objects helper", () => {
		expect(transpileString("const result = Object.assign(target, source)")).toMatchSnapshot();
	});

	test("Nameless object that has function definitions", () => {
		const input = `
		function test(a: any) { }
		test({
			func() { return 3 },
			inner: { out() { return 1 }}
		})`;
		expect(transpileString(input)).toMatchSnapshot();
	});
});
