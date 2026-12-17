import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";
import { literalCases } from "./cases/literals";

describe("Keywords and literals", () => {
	for (const c of literalCases) {
		test(c.name, () => expect(transpileString(c.input)).toEqual(c.expected));
	}
});
