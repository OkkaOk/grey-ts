# grey-ts

Transpile a TypeScript project into GreyScript `.src` files for the game **GreyHack** with full type definitions for GreyHack's API via [`@grey-ts/types`](https://www.npmjs.com/package/@grey-ts/types).

Things that only exist in TypeScript but not GreyScript are injected as shims. Some things were not possible like try/catch so they just print out an error if you use them.

- npm: [`@grey-ts/transpiler`](https://www.npmjs.com/package/@grey-ts/transpiler)
- License: MIT

## Quick start (recommended)

Use the [grey-ts-template](https://github.com/OkkaOk/grey-ts-template) repository for the cleanest start:

```bash
git clone https://github.com/OkkaOk/grey-ts-template my-project
cd my-project
bun install
```

## Manual setup

1. Your project needs a `tsconfig.json` that includes your `.ts` sources which the CLI finds it by walking up from the directory you run it in.
2. The `tsconfig.json` has to set `"noLib": true` and `"types": ["@grey-ts/types"],`
3. Install the dependencies:

```bash
npm install --save-dev @grey-ts/transpiler @grey-ts/types typescript
# or with bun
bun add -d @grey-ts/transpiler @grey-ts/types typescript
```

4. Transpile your entry file:

```bash
npx greyts transpile src/main.ts          # npm
bunx greyts transpile src/main.ts         # bun
```

### CLI options

| Flag                    | Description                                                           |
| ----------------------- | --------------------------------------------------------------------- |
| `-p, --print`           | Print the output instead of writing files (handy for previews)        |
| `-o, --out-dir <dir>`   | Output directory (default: `<project root>/out`)                      |
| `-n, --name <basename>` | Override the output file basename (defaults to the entry file's name) |
| `--verbose`             | Print timing and diagnostics                                          |
| `--ast`                 | Print the parsed AST                                                  |
| `-h, --help`            | Show help                                                             |

Only one entry file is supported from which imports are followed automatically.

## Example usage

Transpiling writes `.src` files to the output directory. GreyHack caps a script at roughly 160k characters, so larger programs are **split into chunks** (`main.src`, `main-2.src`, ...) that link to each other with `import_code`.

```ts
// src/main.ts
function greet(name: string): string {
	return `Hello, ${name}!`;
}

console.log(greet("world"));
```

becomes GreyScript (notice the console being inserted as it doesn't exist as is in GreyScript):

```MiniScript
console = { "clear": @clear_screen }
console.log = function(data)
	print(data.join(", "))
end function
greet = function(name)
	return "Hello, " + name + "!"
end function
console.log([greet("world")])
```

GreyHack's API is typed and renamed to its real names:

`userInput(...)` → `user_input(...)`

`getShell().hostComputer` → `get_shell.host_computer`

etc...

## Supported features

- Functions, arrow functions, nested functions, default/rest parameters
- Classes: inheritance, constructors, parameter properties, getters/setters, `super`
- Enums, object/array destructuring in parameters, spread (arrays and objects)
- Template literals, all operators (`**` → `^`, bitwise ops, `??`, `instanceof`, ...)
- Control flow including labeled loops and `continue` handling
- Switch statements (compiled into if/else chains; fall-through isn't supported)
- Named and namespace imports between your files (inlined into the output)
- Type-only constructs are erased: interfaces, type aliases, `declare`, annotations
- And more...

## Limitations

- **No `try/catch`** — GreyScript has no exception mechanism and I couldn't figure out a way around it.
- Switch limitations: no fall-through (every non-empty case must end with `break`), no `return` inside a case, and no labeled `break`/`continue` across case boundaries.
- No assignment chaining (`a = b = c`) yet.
- No default imports (`import x from "..."`) yet. Use named or namespace imports instead.
- Regex flags (`/re/gi`) are not supported.

## Programmatic usage

```ts
import { transpileProgram, splitIntoFiles } from "@grey-ts/transpiler";

const statements = transpileProgram("src/main.ts", { verbose: false });
const chunks = splitIntoFiles(statements); // ≤155k chars each
```

`transpileProgram` returns the output as an array of statements; `splitIntoFiles` handles the GreyHack size limit and chunk naming. Run it from a directory containing your project's `tsconfig.json`.

## Development

```bash
bun install          # install dependencies
bun test             # run the test suite
bun test -u          # update recorded golden snapshots after intentional output changes
bun run src/index.ts transpile path/to/file.ts   # run the CLI from source
bun run build        # format, test, and bundle to dist/
```

Tests live in `tests/`, one file per feature area. Mechanical transforms with
deterministic output are table-driven: add a case to the matching file in
`tests/cases/` (the case list is the coverage). Cases whose output injects shim
or helper preambles are recorded as golden snapshots in `tests/__snapshots__/`
(commit them; refresh with `bun test -u`).

## Links

- [Template repository](https://github.com/OkkaOk/grey-ts-template)
- [@grey-ts/types](https://www.npmjs.com/package/@grey-ts/types)
- [Issues](https://github.com/OkkaOk/grey-ts/issues)

## License

MIT
