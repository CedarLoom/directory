# AGENTS.md

The product is the CedarLoom Directory (`directory`): call it "Directory", never extension index, database, catalog or registry.

## Commands

Node.js 26, pnpm 12 and uv. Install with `pnpm install --frozen-lockfile --ignore-scripts`.

- `pnpm run check`: every gate ([scripts/check.sh](scripts/check.sh)).
- Single gates (`pnpm run <name>`): `typecheck`, `lint`, `format:check` (`format` writes), `test`, `knip`, `jscpd`, `licenses`, `rubric-lock`; after `test`, `node scripts/changed-coverage.ts`. One test file: `pnpm exec vitest run <file>`. Keep `run`: `pnpm licenses` is built in.

Read an area's guide before changing it:

- [Collector](docs/agents/collector.md): `collect`.
- [Refresh and publish](docs/agents/refresh.md): `validate` and `publish`.
- [Curation](docs/agents/curation.md): what the Directory lists, `curation/`.
- [Site](docs/agents/site.md): `apps/site`, and `visual:update` before the first push of a UI change.
- [Contracts and rubrics](docs/agents/contracts.md): versioning, rubrics, JSON Schemas.
- [Layers](docs/agents/layers.md): packages and allowed imports.
- [Gates and licenses](docs/agents/gates.md): failing gates, coverage floors, dependencies, third-party files, CI and license config.

## Before you push

- Run `pnpm run check` after your last edit, before every push; never use `--no-verify`.
- Wait for CI with `gh run watch <run-id> --interval 30 --compact --exit-status` or `gh pr checks --watch --interval 30`; do not poll.
- `main` stays releasable; fix a red `main` before merging anything else.

## Code

- Make the smallest change that finishes the task, including callers, tests, fixtures, config and docs it breaks. Add no speculative option, flag, layer, shim or future code; name omissions in one report line.
- Reuse before writing: repository code first, a new dependency last ([Gates and licenses](docs/agents/gates.md#dependencies)).
- Validate where data enters and where wrong values lose data or break security. Inside, trust types, the framework and own code: no guard or fallback for impossible cases. Propagate unhandled errors; never swallow or hide them behind defaults.
- One job per function, module and file, named after it; never `utils`, `helpers`, `common`, `misc` or `shared`. Split units with two jobs.
- Keep imports pointing down the layers ([Layers](docs/agents/layers.md)). Tested code takes time, randomness and I/O as parameters.
- Remove code your change made unused. Leave unrelated code, comments and formatting untouched; report unrelated dead code.
- Comment only where code cannot say it: one line, why, not how.

## Tests

- Do not add tests by default. Add one only when it fails if your change is reverted, hardcodes expected values (never computed by production code, locale files or mocks) and runs at the single owning layer.
- Never test copy, translations, CSS classes, constants, third-party libraries, private state, timing or call counts; delete such tests when you touch them.

## Public content

Everything written here is public: commits, branches, pull requests, `REUSE.toml`, docs, comments, the method page and issue forms.

- No reference to private planning or tracking: no repository slug, URL, issue number, decision id, board name or private doc reference.
- No decision or approval wording ("owner decision", "approved", decision dates) and no local paths.
- License, method and policy text states what holds in a neutral tone. `eikelandin/BenchKeeper` is public and may be named; private repositories may not.
