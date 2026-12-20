import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

/**
 * Class output is long multi-line code, so scenarios are recorded as golden
 * snapshots (`bun test -u` refreshes). The recorded output shows exactly what
 * each class feature becomes in GreyScript.
 */
describe("Classes", () => {
	test("Class instantiation", () => {
		expect(transpileString("class Empty {}; const empty = new Empty()")).toMatchSnapshot();
	});

	test("Class expression with static methods", () => {
		const input = `
		const Abba = class {
			static hello() {
				console.log("Static Hello!")
			}

			hello() {
				Abba.hello()
				console.log("My hello!");
			}
		}
		const abba = new Abba();
		abba.hello();
		Abba.hello();`;
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("Class with constructor", () => {
		expect(
			transpileString("class Point { constructor(x, y) { this.x = x; this.y = y } }"),
		).toMatchSnapshot();
	});

	test("Class with methods (this becomes self)", () => {
		expect(
			transpileString("class Point { constructor(x) { this.x = x } getX() { return this.x } }"),
		).toMatchSnapshot();
	});

	test("Class with parameter properties", () => {
		expect(transpileString("class Point { constructor(public x, public y) {} }")).toMatchSnapshot();
	});

	test("Class with getters and setters", () => {
		const input =
			"class Point { constructor(x) { this.x = x } get value() { return this.x } set value(v) { this.x = v } }";
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("Class with property declaration", () => {
		expect(
			transpileString("class Point { constructor(x) { this.x = x } count = 0 }"),
		).toMatchSnapshot();
	});

	test("Class with default constructor", () => {
		expect(transpileString("class Point { x = 0 }")).toMatchSnapshot();
	});

	test("Class extending another class", () => {
		expect(transpileString("class A {} class B extends A {} ")).toMatchSnapshot();
	});

	test("Class method calling another method", () => {
		expect(
			transpileString(
				"class Point { constructor(x) { this.x = x } double() { return this.x * 2 } }",
			),
		).toMatchSnapshot();
	});

	test("Class with declare modifier is ignored", () => {
		expect(transpileString("declare class Point { x: number }")).toEqual("");
	});

	test("Constructor with bare return becomes return self", () => {
		expect(transpileString("class Point { constructor() { return } }")).toMatchSnapshot();
	});

	test("Setter with += operator", () => {
		const input =
			"class Box { constructor() { this._v = 0 } get v() { return this._v } set v(d) { this._v += d } }";
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("super property access", () => {
		expect(
			transpileString(
				"class A { getX() { return 1 } } class B extends A { getX() { return super.getX() } }",
			),
		).toMatchSnapshot();
	});
});
