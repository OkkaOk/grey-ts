import { describe, expect, test } from "bun:test";
import { transpileString } from "../src/transpiler";

describe("Identifiers", () => {
	test("hostComputer", () => {
		expect(transpileString("const shell = getShell().hostComputer")).toEqual(
			"shell = get_shell.host_computer",
		);
	});
});
