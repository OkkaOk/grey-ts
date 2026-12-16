/** biome-ignore-all lint/suspicious/noTemplateCurlyInString: Compains about string tests otherwise*/

import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

describe("Identifiers", () => {
	test("hostComputer", () => {
		expect(transpileString("const shell = getShell().hostComputer")).toEqual(
			"shell = get_shell.host_computer",
		);
	});
});

describe("Shims", () => {
	test("Math.max", () => {
		expect(transpileString("const myMax = Math.max(6, 2, 8, 3)")).toInclude(
			`myMax = Math.max([6, 2, 8, 3])`,
		);
	});

	test("Math.min", () => {
		expect(transpileString("const myMin = Math.min(6, 2, 8, 3)")).toInclude(
			`myMin = Math.min([6, 2, 8, 3])`,
		);
	});

	test("Math.sqrt", () => {
		expect(transpileString("const root = Math.sqrt(16)")).toInclude("root = Math.sqrt(16)");
	});

	test("Math.floor", () => {
		expect(transpileString("const floored = Math.floor(3.7)")).toInclude(
			"floored = Math.floor(3.7)",
		);
	});
});

describe("Arrays", () => {
	test("Array.concat", () => {
		expect(transpileString("const myArr = [1,2,3].concat([4,5,6], 7)")).toInclude(
			`myArr = [1, 2, 3].concat([[4, 5, 6], 7])`,
		);
	});

	test("Array.push", () => {
		expect(transpileString("[1,2,3].push(4,5,6)")).toInclude(`[1, 2, 3].push_many([4, 5, 6])`);
	});
});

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
		expect(transpileString("const result = Math.max(...[1, 2, 3, 4, 5])")).toInclude(
			"result = Math.max([1, 2, 3, 4, 5])",
		);
	});

	test("Array variable spread in function call", () => {
		expect(
			transpileString(
				["const myArr = [1,2,3]", "const result = Math.max(...myArr, 4, 5, ...myArr)"].join("\n"),
			),
		).toInclude("result = Math.max(myArr + [4, 5] + myArr)");
	});
});

describe("Operators", () => {
	test("Power", () => {
		expect(transpileString("const pow = 2 ** 8")).toEqual("pow = 2 ^ 8");
	});

	test("Power assignment", () => {
		expect(transpileString("let n = 2; n **= 3")).toInclude("n = n ^ 3");
	});

	test("Logical operators", () => {
		expect(transpileString("const result = 1 > 0 && 2 > 1")).toEqual("result = 1 > 0 and 2 > 1");
		expect(transpileString("const result = 1 > 2 || 2 > 1")).toInclude(
			"result = or_op(1 > 2, 2 > 1)",
		);
	});

	test("Nullish coalescing", () => {
		expect(transpileString('const val = maybe ?? "fallback"')).toInclude(
			'nullish_coalescing_op(maybe, "fallback")',
		);
	});

	test("Nullish coalescing assignment", () => {
		expect(transpileString("let maybe; maybe ??= 5")).toInclude(
			"maybe = nullish_coalescing_op(maybe, 5)",
		);
	});

	test("Bitwise and", () => {
		expect(transpileString("const r = 5 & 3")).toEqual('r = bitwise("&", 5, 3)');
	});

	test("Bitwise or", () => {
		expect(transpileString("const r = 5 | 3")).toEqual('r = bitwise("|", 5, 3)');
	});

	test("Bitwise xor", () => {
		expect(transpileString("const r = 5 ^ 3")).toEqual('r = bitwise("^", 5, 3)');
	});

	test("Bitwise left shift", () => {
		expect(transpileString("const r = 5 << 2")).toEqual('r = bitwise("<<", 5, 2)');
	});

	test("Bitwise right shift", () => {
		expect(transpileString("const r = 5 >> 2")).toEqual('r = bitwise(">>", 5, 2)');
	});

	test("Bitwise complement", () => {
		expect(transpileString("const r = ~5")).toEqual('r = bitwise("~", 5)');
	});

	test("Bitwise shift assignment", () => {
		expect(transpileString("let r = 5; r <<= 2")).toInclude('r = bitwise("<<", r, 2)');
	});

	test("In operator", () => {
		expect(transpileString('const found = "key" in obj')).toEqual('found = obj.hasIndex("key")');
	});

	test("instanceof", () => {
		expect(transpileString("const x = [1,2,3]; const isArr = x instanceof Array")).toContain(
			"isArr = x isa list",
		);
	});

	test("Compound assignment", () => {
		expect(transpileString("let n = 5; n += 2")).toEqual("n = 5\nn = n + 2");
		expect(transpileString("let n = 5; n -= 2")).toEqual("n = 5\nn = n - 2");
		expect(transpileString("let n = 5; n *= 2")).toEqual("n = 5\nn = n * 2");
		expect(transpileString("let n = 5; n /= 2")).toEqual("n = 5\nn = n / 2");
		expect(transpileString("let n = 5; n %= 2")).toEqual("n = 5\nn = n % 2");
	});

	test("Unary plus", () => {
		expect(transpileString('const num = +"42"')).toEqual('num = str("42").val');
	});

	test("Unary not", () => {
		expect(transpileString("const neg = !flag")).toEqual("neg = not flag");
	});

	test("Unary negation", () => {
		expect(transpileString("const neg = -x")).toEqual("neg = -x");
	});

	test("Parenthesized expression", () => {
		expect(transpileString("const r = (1 + 2) * 3")).toEqual("r = (1 + 2) * 3");
	});
});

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
});

describe("Control flow", () => {
	test("For loop", () => {
		expect(transpileString("for (let i = 0; i < 10; i++) { console.log(i) }")).toInclude(
			"i = 0\nwhile i < 10\n\tconsole.log([i])\n\ti = i + 1\nend while",
		);
	});

	test("For-of loop", () => {
		expect(transpileString("for (const item of arr) { console.log(item) }")).toInclude(
			"for item in arr\n\tconsole.log([item])\nend for",
		);
	});

	test("For-in loop", () => {
		expect(transpileString("for (const key in obj) { console.log(key) }")).toInclude(
			"for key in obj.indexes\n\tconsole.log([key])\nend for",
		);
	});

	test("While loop", () => {
		expect(transpileString("while (cond) { doSomething() }")).toInclude(
			"while cond\n\tdoSomething\nend while",
		);
	});

	test("Do-while loop", () => {
		expect(transpileString("do { doSomething() } while (cond)")).toInclude(
			"did_once = 0\nwhile not did_once or cond\n\tdid_once = 1\n\tdoSomething\nend while",
		);
	});

	test("If-else statement", () => {
		expect(
			transpileString(
				'const x = 0\nif (x > 0) { console.log("positive") } else { console.log("negative") }',
			),
		).toInclude(
			'if x > 0 then\n\tconsole.log(["positive"])\nelse\n\tconsole.log(["negative"])\nend if',
		);
	});

	test("If statement without braces", () => {
		expect(transpileString('const x = 5; if (x > 0) console.log("positive")')).toInclude(
			'if x > 0 then console.log(["positive"])',
		);
	});

	test("If-else if-else chain", () => {
		expect(transpileString("if (x > 0) { a() } else if (x < 0) { b() } else { c() }")).toInclude(
			"else if x < 0 then",
		);
	});

	test("Continue statement", () => {
		expect(
			transpileString("for (const item of arr) { if (item === 0) continue; console.log(item) }"),
		).toInclude("continue");
	});

	test("Break statement", () => {
		expect(transpileString("while (true) { break }")).toInclude("break");
	});

	test("Labeled break", () => {
		expect(
			transpileString(
				"arr = [1,2,3]; outer: for (const item of arr) { if (item === 0) { break outer; }; console.log(item) }",
			),
		).toInclude("outerBroke = 1\n\t\tbreak");
	});

	test("Return statement with expression", () => {
		expect(transpileString("function test() { return 42 }")).toInclude("return 42");
	});

	test("Return statement without expression", () => {
		expect(transpileString("function test() { return }")).toInclude("return");
	});

	test("For loop with continue", () => {
		expect(
			transpileString("for (let i = 0; i < 10; i++) { if (i === 5) continue; console.log(i) }"),
		).toInclude("if not state_");
	});
});

describe("Functions", () => {
	test("Function declaration", () => {
		expect(transpileString("function greet(name) { return `Hello, ${name}!` }")).toInclude(
			'greet = function(name)\n\treturn "Hello, " + name + "!"\nend function',
		);
	});

	test("Arrow function as variable", () => {
		expect(transpileString("const greet = (name) => `Hello, ${name}!`")).toInclude(
			'greet = function(name)\n\treturn "Hello, " + name + "!"\nend function',
		);
	});

	test("Arrow function with expression body", () => {
		expect(transpileString("const double = (x) => x * 2")).toInclude(
			"function(x)\n\treturn x * 2\nend function",
		);
	});

	test("Function expression", () => {
		expect(transpileString("const greet = function(name) { return `Hello, ${name}!` }")).toInclude(
			'greet = function(name)\n\treturn "Hello, " + name + "!"\nend function',
		);
	});

	test("Function passed as argument (function reference)", () => {
		expect(transpileString("const apply = (fn, val) => fn(val); apply(double, 5)")).toInclude(
			"fn(val)",
		);
	});

	test("Arrow function passed to array method", () => {
		expect(transpileString("const doubled = [1,2,3].map((x) => x * 2)")).toInclude("map");
	});

	test("Function with default parameters", () => {
		expect(
			transpileString('function greet(name = "world") { return `Hello, ${name}!` }'),
		).toInclude('name = "world"');
	});

	test("Function with optional parameters", () => {
		expect(transpileString("function greet(name?: string) { return name }")).toInclude(
			"function(name)",
		);
	});

	test("Function with rest parameters", () => {
		expect(
			transpileString(
				"function sum(...nums) { let t = 0; for (const n of nums) t += n; return t }",
			),
		).toInclude("function");
	});

	test("Nested function declarations", () => {
		expect(
			transpileString("function outer() { function inner() { return 1 } return inner() }"),
		).toInclude("inner = function");
	});
});

describe("Classes", () => {
	test("Class with constructor", () => {
		expect(
			transpileString("class Point { constructor(x, y) { this.x = x; this.y = y } }"),
		).toInclude(
			"Point = {}\nPoint.constructor = function(x, y)\n\tself.x = x\n\tself.y = y\n\treturn self\nend function",
		);
	});

	test("Class with methods", () => {
		expect(
			transpileString("class Point { constructor(x) { this.x = x } getX() { return this.x } }"),
		).toInclude("Point.getX = function");
	});

	test("Class with parameter properties", () => {
		expect(transpileString("class Point { constructor(public x, public y) {} }")).toInclude(
			"self.x = x\n\tself.y = y",
		);
	});

	test("Class with getters and setters", () => {
		const input =
			"class Point { constructor(x) { this.x = x } get value() { return this.x } set value(v) { this.x = v } }";
		expect(transpileString(input)).toInclude("value = function");
		expect(transpileString(input)).toInclude("set_value = function");
	});

	test("Class with property declaration", () => {
		expect(transpileString("class Point { constructor(x) { this.x = x } count = 0 }")).toInclude(
			"count = 0",
		);
	});

	test("Class with default constructor", () => {
		expect(transpileString("class Point { x = 0 }")).toInclude(
			"Point.constructor = function\n\treturn self\nend function",
		);
	});

	test("Class extending another class", () => {
		expect(transpileString("class A {} class B extends A {} ")).toInclude("B = new A");
	});

	test("Class method calling another method", () => {
		expect(
			transpileString(
				"class Point { constructor(x) { this.x = x } double() { return this.x * 2 } }",
			),
		).toInclude("self.x * 2");
	});

	test("Class with declare modifier is ignored", () => {
		expect(transpileString("declare class Point { x: number }")).toEqual("");
	});

	test("Constructor with bare return becomes return self", () => {
		expect(transpileString("class Point { constructor() { return } }")).toInclude("return self");
	});

	test("Setter with += operator", () => {
		expect(
			transpileString(
				"class Box { constructor() { this._v = 0 } get v() { return this._v } set v(d) { this._v += d } }",
			),
		).toInclude("Box.set_v = function(d)\n\tself._v = self._v + d\nend function");
	});
});

describe("Objects", () => {
	test("Object literal", () => {
		expect(transpileString('const obj = { a: 1, b: "two" }')).toEqual(
			'obj = { "a": 1, "b": "two" }',
		);
	});

	test("Object with method", () => {
		expect(transpileString('const obj = { greet() { return "hi" } }')).toInclude(
			"obj.greet = function",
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

	test("Object with spread", () => {
		expect(transpileString("const base = { a: 1 }; const obj = { ...base, b: 2 }")).toInclude(
			'obj = assign_objects(base, [{ "b": 2 }])',
		);
	});

	test("Object with spread of array literal", () => {
		expect(transpileString("const obj = { ...[1,2], b: 3, c: 4, ...[3, 4] }")).toInclude(
			'assign_objects(assign_objects({}, [1, 2]), [{ "b": 3, "c": 4 }, [3, 4]])',
		);
	});

	test("delete PropertyAccess", () => {
		expect(transpileString("delete obj.key")).toEqual('obj.remove("key")');
	});

	test("delete ElementAccess", () => {
		expect(transpileString('delete obj["key"]')).toEqual('obj.remove("key")');
	});
});

describe("Binding patterns", () => {
	test("ArrayBindingPattern as parameter", () => {
		expect(
			transpileString(
				"function process([first, second, ...rest]: [string, number, number, number]) { console.log(first, second, rest); }",
			),
		).toInclude("_arr[0], _arr[1], _arr[2:]");
	});

	test("Array destructuring in parameters", () => {
		expect(transpileString("function test([a, b]) { return a + b }")).toInclude(
			"function(_arr)\n\treturn _arr[0] + _arr[1]",
		);
	});

	test("Array destructuring with omitted element", () => {
		expect(transpileString("function test([a, , c]) { return a + c }")).toInclude(
			"function(_arr)\n\treturn _arr[0] + _arr[2]",
		);
	});

	test("ObjectBindingPattern as parameter", () => {
		expect(
			transpileString(
				"function process({ age: realAge, address, name }: { age: number, address: string, name: string }) { console.log(realAge, address, name); }",
			),
		).toInclude("_obj.age, _obj.address, _obj.name");
	});
});

describe("Type conversions", () => {
	test("String()", () => {
		expect(transpileString("const s = String(42)")).toEqual("s = str(42)");
	});

	test("Number()", () => {
		expect(transpileString('const n = Number("42")')).toEqual('n = str("42").val');
	});

	test("Boolean() with truthy value", () => {
		expect(transpileString("const b = Boolean(1)")).toEqual("b = (not (not 1))");
	});

	test("Boolean() with no args", () => {
		expect(transpileString("const b = Boolean()")).toEqual("b = 0");
	});

	test("Object.keys", () => {
		expect(transpileString("const keys = Object.keys(obj)")).toEqual("keys = obj.indexes");
	});

	test("Object.values", () => {
		expect(transpileString("const values = Object.values(obj)")).toEqual("values = obj.values");
	});

	test("Object.hasOwn", () => {
		expect(transpileString('const has = Object.hasOwn(obj, "key")')).toEqual(
			'has = obj.hasIndex("key")',
		);
	});

	test("Object.assign", () => {
		expect(transpileString("const result = Object.assign(target, source)")).toInclude(
			"assign_objects(target, source)",
		);
	});

	test("Object.size", () => {
		expect(transpileString("const size = Object.size(obj)")).toEqual("size = obj.len");
	});

	test("Object.indexOf", () => {
		expect(transpileString("const idx = Object.indexOf(obj, 42)")).toEqual("idx = obj.indexOf(42)");
	});

	test("Object.remove", () => {
		expect(transpileString('Object.remove(obj, "key")')).toEqual('obj.remove("key")');
	});

	test("Object.shift", () => {
		expect(transpileString("const first = Object.shift(obj)")).toEqual("first = obj.pull");
	});

	test("Array.length property", () => {
		expect(transpileString("const arrlen = [1,2].length")).toEqual("arrlen = [1, 2].len");
	});

	test("Array.push single element", () => {
		expect(transpileString("const arr=[1,2]; arr.push(1)")).toInclude("arr.push_many([1])");
	});

	test("Array.unshift", () => {
		expect(transpileString("arr.unshift(1)")).toInclude("unshift");
	});

	test("Array.includes", () => {
		expect(transpileString("const has = arr.includes(1)")).toInclude("includes");
	});

	test("Array.reverse", () => {
		expect(transpileString("arr.reverse()")).toInclude("reverse");
	});

	test("Array.filter", () => {
		expect(transpileString("const evens = arr.filter((x) => x % 2 === 0)")).toInclude("filter");
	});

	test("Array.find", () => {
		expect(transpileString("const first = arr.find((x) => x > 2)")).toInclude("find");
	});

	test("Array.some", () => {
		expect(transpileString("const has = arr.some((x) => x > 2)")).toInclude("some");
	});

	test("Array.every", () => {
		expect(transpileString("const all = arr.every((x) => x > 0)")).toInclude("every");
	});

	test("Array.toString", () => {
		expect(transpileString("const s = arr.toString()")).toInclude("toString");
	});

	test("String.startsWith", () => {
		expect(transpileString('const starts = "hello".startsWith("he")')).toInclude("startsWith");
	});

	test("String.endsWith", () => {
		expect(transpileString('const ends = "hello".endsWith("lo")')).toInclude("endsWith");
	});

	test("String.repeat", () => {
		expect(transpileString('const rep = "ab".repeat(3)')).toInclude("repeatSelf");
	});

	test("String.includes", () => {
		expect(transpileString('const has = "hello".includes("ell")')).toInclude("includes");
	});

	test("String.trimStart", () => {
		expect(transpileString('const trimmed = "  hi".trimStart()')).toInclude("trimStart");
	});

	test("String.trimEnd", () => {
		expect(transpileString('const trimmed = "hi  ".trimEnd()')).toInclude("trimEnd");
	});

	test("Number.toFixed", () => {
		expect(transpileString("const fixed = (3.14159).toFixed(2)")).toInclude("toFixed");
	});

	test("Number.toString", () => {
		expect(transpileString("const s = (42).toString()")).toInclude("toString");
	});

	test("Function.toString", () => {
		expect(transpileString("const fn = function() {}; const s = fn.toString()")).toInclude(
			"s = (@fn).toString",
		);
	});

	test("isType", () => {
		expect(transpileString('const t = isType(x, "string")')).toInclude("is_type");
	});

	test("String.length via property access", () => {
		expect(transpileString('const len = "hello".length')).toEqual('len = "hello".len');
	});

	test("Array.shift property access", () => {
		expect(transpileString("const first = [1,2,3].shift()")).toInclude("pull");
	});

	test("String prototype modification", () => {
		expect(transpileString("String.prototype.bold = function () { return `<b>${this}</b>`; };")).toInclude("string.bold");
	});
});

describe("Enums", () => {
	test("Numeric enum", () => {
		expect(transpileString("enum Direction { Up, Down }")).toEqual(
			'Direction = { "Up": 0, 0: "Up", "Down": 1, 1: "Down" }',
		);
	});

	test("Numeric enum with explicit values", () => {
		expect(transpileString("enum Direction { Up = 1, Down = 2 }")).toEqual(
			'Direction = { "Up": 1, 1: "Up", "Down": 2, 2: "Down" }',
		);
	});

	test("String enum", () => {
		expect(transpileString('enum Direction { Up = "up", Down = "down" }')).toEqual(
			'Direction = { "Up": "up", "Down": "down" }',
		);
	});
});

describe("Keywords and literals", () => {
	test("undefined becomes null", () => {
		expect(transpileString("const x = undefined")).toEqual("x = null");
	});

	test("true becomes 1", () => {
		expect(transpileString("const x = true")).toEqual("x = 1");
	});

	test("false becomes 0", () => {
		expect(transpileString("const x = false")).toEqual("x = 0");
	});

	test("null stays null", () => {
		expect(transpileString("const x = null")).toEqual("x = null");
	});

	test("this inside a class method becomes self", () => {
		expect(
			transpileString("class Point { constructor(x) { this.x = x } getX() { return this.x } }"),
		).toInclude("self.x");
	});

	test("super property access", () => {
		expect(
			transpileString(
				"class A { getX() { return 1 } } class B extends A { getX() { return super.getX() } }",
			),
		).toInclude("super");
	});

	test("Regular expression literal", () => {
		expect(transpileString("const re = /hello/")).toInclude('"hello"');
	});

	test("Type alias is ignored", () => {
		expect(transpileString("type Point = { x: number, y: number }")).toEqual("");
	});

	test("Interface is ignored", () => {
		expect(transpileString("interface Point { x: number }")).toEqual("");
	});

	test("Namespace is ignored", () => {
		expect(transpileString("namespace MyNs { export const x = 1 }")).toEqual("");
	});

	test("declare variable is ignored", () => {
		expect(transpileString("declare const x: number")).toEqual("");
	});

	test("Non-null assertion is unwrapped", () => {
		expect(transpileString("const x = obj!.prop")).toEqual("x = obj.prop");
	});

	test("As expression is unwrapped", () => {
		expect(transpileString("const x = 5 as number")).toEqual("x = 5");
	});
});

describe("Global objects", () => {
	test("console.log with multiple args", () => {
		expect(transpileString('console.log("a", "b")')).toInclude('console.log(["a", "b"])');
	});

	test("Math.PI", () => {
		expect(transpileString("const pi = Math.PI")).toInclude("Math.PI");
	});

	test("Math methods", () => {
		expect(transpileString("const v = Math.abs(-5)")).toInclude("Math.abs");
		expect(transpileString("const v = Math.ceil(1.2)")).toInclude("Math.ceil");
	});

	test("console.clear", () => {
		expect(transpileString("console.clear()")).toInclude("clear_screen");
	});
});
