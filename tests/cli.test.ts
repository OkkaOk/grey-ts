import { describe, expect, test } from "bun:test";
import { splitIntoFiles } from "../src/utils";

describe("CLI", () => {
	test("File Splitting", () => {
		const statement = "0123456789".repeat(100); // 1000 chars
		const statements: string[] = [];
		for (let i = 0; i < 200; i++) {
			statements.push(statement);
		}
		expect(splitIntoFiles(statements).length).toBe(2);
	});

	test("File Splitting when impossible to split to multiple", () => {
		const statement = "0123456789".repeat(100); // 1000
		const statements = [statement.repeat(200)];
		expect(splitIntoFiles(statements).length).toBe(1);
	});
});
