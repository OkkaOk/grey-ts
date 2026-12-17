/** A mechanical transpile case: exact input and its exact expected output. */
export interface TranspileCase {
	name: string;
	input: string;
	/** The complete expected transpiled GreyScript output */
	expected: string;
}
