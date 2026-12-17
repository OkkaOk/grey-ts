import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

/**
 * Control flow output is multi-line and often includes console shims,
 * so every case is recorded as a golden snapshot (`bun test -u` refreshes).
 */
describe("Control flow", () => {
	test("For loop", () => {
		expect(transpileString("for (let i = 0; i < 10; i++) { console.log(i) }")).toMatchSnapshot();
	});

	test("For-of loop", () => {
		expect(transpileString("for (const item of arr) { console.log(item) }")).toMatchSnapshot();
	});

	test("For-in loop", () => {
		expect(transpileString("for (const key in obj) { console.log(key) }")).toMatchSnapshot();
	});

	test("While loop", () => {
		expect(transpileString("while (cond) { doSomething() }")).toMatchSnapshot();
	});

	test("Do-while loop", () => {
		expect(transpileString("do { doSomething() } while (cond)")).toMatchSnapshot();
	});

	test("If-else statement", () => {
		const input =
			'const x = 0\nif (x > 0) { console.log("positive") } else { console.log("negative") }';
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("If statement without braces", () => {
		expect(transpileString('const x = 5; if (x > 0) console.log("positive")')).toMatchSnapshot();
	});

	test("If-else if-else chain", () => {
		expect(
			transpileString("if (x > 0) { a() } else if (x < 0) { b() } else { c() }"),
		).toMatchSnapshot();
	});

	test("Continue statement", () => {
		expect(
			transpileString("for (const item of arr) { if (item === 0) continue; console.log(item) }"),
		).toMatchSnapshot();
	});

	test("Break statement", () => {
		expect(transpileString("while (true) { break }")).toMatchSnapshot();
	});

	test("Nested For loop with labeled continue", () => {
		const input = `
		outer: for (let i = 0; i < 3; i++) {
			for (let j = 0; j < 3; j++) {
				if (j === 2) { continue outer };
				console.log(i, j)
			}
		}`;
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("Nested For loop with labeled break", () => {
		const input = `
		const arr = [1,2,3];
		outer: for (const item of arr) {
			for (let i = 0; i < 5; i++) {
				if (item === 2 && i === 3) { break outer; };
				console.log(item, i)
			}
		}`;
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("Triple nested For loop with labeled break", () => {
		const input = `
		outer: for (let i = 0; i < 3; i++) {
			inner: for (let j = 0; j < 3; j++) {
				for (let k = 0; k < 3; k++) {
					console.log(i, j, k);
					if (j === 2) { break inner; }
					if (i === 1 && j === 1 && k === 1) { break outer; }
				}
			}
		}`;
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("Return statement with expression", () => {
		expect(transpileString("function test() { return 42 }")).toMatchSnapshot();
	});

	test("Return statement without expression", () => {
		expect(transpileString("function test() { return }")).toMatchSnapshot();
	});

	test("For loop with continue", () => {
		expect(
			transpileString("for (let i = 0; i < 10; i++) { if (i === 5) continue; console.log(i) }"),
		).toMatchSnapshot();
	});

	test("Simple switch case", () => {
		const input = `
		const myStr: string = "dog";
		switch (myStr) {
			case "dog":
				console.log("NO!");
				break;
			case "cat":
			case "bird": {
				console.log("YES!");
				break;
			}
			default:
				console.log(myStr);
		}`;
		expect(transpileString(input)).toMatchSnapshot();
	});

	test("Switch case with outer variable assignment", () => {
		const input = `
		const myStr: string = "dog";
		function test() {
			let myVar = "aaa";
			switch (myStr) {
				case "dog":
					myVar = "abc"
					console.log(myVar);
					console.log("NO!")
					break
				case "cat":
				case "bird": {
					console.log("YES!")
					break;
				}
				default:
					console.log(myStr);
			}
		}
		test()`;
		expect(transpileString(input)).toMatchSnapshot();
	});
});
