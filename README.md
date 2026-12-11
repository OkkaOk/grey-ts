# grey-ts

To install dependencies:

```bash
bun install
```

To run and transpile a file:

```bash
bun run src/index.ts transpile pathToMyFile.ts
```

Or build this source and add in another project, then in your project run

```bash
# npx
npx greyts transpile pathToMyFile.ts

# bun
bun greyts transpile pathToMyFile.ts
```

To easily start writing your code for GreyHack, use [this template](https://github.com/OkkaOk/grey-ts-template) instead of using this manually.
