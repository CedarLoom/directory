# Layers

The workspace packages, the layer of each and what each may import. Read it before adding an import across packages or a new package.

| Package              | Layer                  | Holds                                                                  | May import               |
| -------------------- | ---------------------- | ---------------------------------------------------------------------- | ------------------------ |
| `packages/contracts` | logic: no Node, no DOM | schemas, generated JSON Schemas, canonical JSON and content hash       | nothing of the workspace |
| `packages/scoring`   | logic: no Node, no DOM | rubric loader, scorer, file signals                                    | `contracts`              |
| `apps/collector`     | Node                   | source adapters, HTTP client, analyzers, fit labeler, the command line | `contracts`, `scoring`   |
| `apps/site`          | DOM                    | the site                                                               | `contracts`, `scoring`   |

Imports point down, never up. Each package's `tsconfig.json` sets the `lib` and `types` of its layer; every logic package includes [packages/contracts/src/zod-globals.d.ts](../../packages/contracts/src/zod-globals.d.ts), which declares the part of `URL` that zod's types name. The logic packages leave their `*.test.ts` files to the root `tsconfig.json`, which typechecks them with the Node types the test runner needs. The `no-restricted-imports` overrides in [.oxlintrc.json](../../.oxlintrc.json) refuse Node imports in logic and the site and imports that point up or across.
