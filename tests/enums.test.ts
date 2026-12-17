import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";
import { enumCases } from "./cases/enums";

describe("Enums", () => {
	for (const c of enumCases) {
		test(c.name, () => expect(transpileString(c.input)).toEqual(c.expected));
	}
});
