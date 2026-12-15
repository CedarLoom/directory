# AGENTS.md

## Commands

Node.js 26, pnpm 12 and uv. Install with `pnpm install --frozen-lockfile --ignore-scripts`.

- `pnpm run check`: every gate ([scripts/check.sh](scripts/check.sh)), the one to run before a push.
- Single gates, each as `pnpm run <name>`: `typecheck`, `lint`, `format:check` (`format` writes), `test`, `knip`, `jscpd`, `licenses`, `rubric-lock`; the changed-line floor runs as `node scripts/changed-coverage.ts` after `test`. `test` measures coverage and fails below a floor; one test file runs without it as `pnpm exec vitest run <file>`. Keep `run`: `pnpm licenses` alone is pnpm's built-in command.
- Before you change an area, read its guide:
  - [Collector](docs/agents/collector.md): what `collect` reads, writes and asks the models.
  - [Refresh and publish](docs/agents/refresh.md): `validate`, `publish`, removals, score histories and corrections.
  - [Curation files](docs/agents/curation.md): exclusions and categories.
  - [Site](docs/agents/site.md): the site build, its data, brand files and screenshots.
  - [Contracts and rubrics](docs/agents/contracts.md): released rubrics and their lock, generated JSON Schemas.
  - [Gates and licenses](docs/agents/gates.md): read it when a gate fails, before adding a dependency, a third-party file or icon, and before changing `.github/workflows/ci.yml`, `.github/dependency-review-config.json` or `apps/collector/src/license-templates.json`.

## Before you push

- Run `pnpm run check` after your last edit, right before every push. Never use `--no-verify`.
- Before the first push of a change to the site's UI, run `pnpm --filter @directory/site run visual:update` and commit the screenshots it writes into `apps/site/e2e/__screenshots__` ([Site](docs/agents/site.md) covers a machine without podman or docker).
- Don't poll CI: wait with `gh run watch <run-id> --interval 30 --compact --exit-status` or `gh pr checks --watch --interval 30`.
- main stays releasable. A red main is fixed before anything else merges.

## Code

- Make the smallest change that does the whole task, including the callers, tests, fixtures, configuration and docs it breaks or changes. Add nothing speculative: no option, flag, layer, shim or "for later" code; name what you left out in one line of the report.
- Reuse in this order: code the repository has (extend it, never a parallel version; abstract at the second caller, not the first), the standard library or platform, an installed dependency, a maintained package (recent releases, a license the project allows, a size that fits; name it and why in the pull request), own code. A few own lines beat a new dependency.
- Validate where data enters (user input, files, the network, another process) and where a wrong value loses data or breaks security. Inside, trust the types, the framework and your own code: no guard or fallback for a case that cannot happen. An error you cannot handle propagates; never swallow it or hide it behind a default.
- One job per function, module and file, named after it; never `utils`, `helpers`, `common`, `misc` or `shared`. A unit that wants such a name has two jobs: split it.
- Keep the layers below: imports point down, never up. Code that gets a test takes the time, randomness and I/O it uses as parameters.
- Remove what your change made unused. Leave other code, comments and formatting as they are; name unrelated dead code in the report.
- Comments only where the code cannot say it: one line, the why, not the how.
- Versioning: a change to a v1 field that a reader of the earlier contract would refuse, or that refuses a value the earlier contract accepted, needs a new `schemaVersion`; a collector change in what a signal measures needs a new rubric version. Both hold from the first published data on; until then the v1 contract and what a signal measures change in place. Rubric files and generated JSON Schemas: [Contracts and rubrics](docs/agents/contracts.md).

### Layers

| Package              | Layer                  | Holds                                                                  | May import               |
| -------------------- | ---------------------- | ---------------------------------------------------------------------- | ------------------------ |
| `packages/contracts` | logic: no Node, no DOM | schemas, generated JSON Schemas, canonical JSON and content hash       | nothing of the workspace |
| `packages/scoring`   | logic: no Node, no DOM | rubric loader, scorer, file signals                                    | `contracts`              |
| `apps/collector`     | Node                   | source adapters, HTTP client, analyzers, fit labeler, the command line | `contracts`, `scoring`   |
| `apps/site`          | DOM                    | the site                                                               | `contracts`, `scoring`   |

Each package's `tsconfig.json` sets the `lib` and `types` of its layer; every logic package includes [packages/contracts/src/zod-globals.d.ts](packages/contracts/src/zod-globals.d.ts), which declares the part of `URL` that zod's types name. The logic packages leave their `*.test.ts` files to the root `tsconfig.json`, which typechecks them with the Node types the test runner needs. The `no-restricted-imports` overrides in [.oxlintrc.json](.oxlintrc.json) refuse Node imports in logic and the site and imports that point up or across.

## Tests

- Do not add tests by default. Add one only when it fails if your change is reverted, hardcodes its expected values (never computed by production code, locale files or mocks), and runs at the single layer that owns the behavior.
- Never test copy or translations, CSS classes, constants, third-party libraries, private state, timing or call counts. When you touch such a test, delete it instead of updating it.
- Coverage has fixed floors, per package, for `scripts/` and for changed lines, which `pnpm run test`, `node scripts/changed-coverage.ts` and the check script enforce ([Gates and licenses](docs/agents/gates.md)).
- A test written only to reach a floor breaks the rules above: it is not added.

## Public content

The repository is meant to go public, so everything written into it is public text from the first commit: commits, branch names, pull request titles and bodies, `REUSE.toml` comments, this file, code comments, the method page and issue forms.

- No reference to a private planning or tracking place: no repository slug, URL, issue number, decision ids, board names or line references into private docs.
- No decision or approval wording ("owner decision", "approved", decision dates) and no local paths.
- License, method and policy text states what holds, in a neutral tone.
- `eikelandin/BenchKeeper` is public and may be named; private repositories may not.

## Naming

The product is the CedarLoom Directory, code name `directory`. Use "Directory" in names and text; never call it an extension index, database, catalog or registry.

## Curation

- The Directory lists items, not people or organizations: no page, total or ranking per owner.
- Records hold no contact data: no email address, phone number or postal address of an owner or author.
