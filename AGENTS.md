# AGENTS.md

The product is the CedarLoom Directory: call it "Directory", never extension index, database, catalog or registry.

## Commands

Node.js 26, pnpm 12 and uv.

- `pnpm install --frozen-lockfile --ignore-scripts`: install.
- `pnpm run check`: every gate. Run it after your last edit, before every push. Never use `--no-verify`.
- `pnpm run <name>`: one gate that is a script of `package.json`, such as `typecheck`, `lint` or `knip`. [scripts/check.sh](scripts/check.sh) has the commands of the others. `format` writes. Keep `run`: `pnpm licenses` is built in.
- `pnpm exec vitest run <file>`: one test file.
- `gh pr checks --watch --interval 30`: wait for CI with this, don't poll. For a run without a pull request: `gh run watch <run-id> --interval 30 --compact --exit-status`.

Read an area's guide before changing it:

- [Collector](docs/agents/collector.md): `collect`.
- [Refresh and publish](docs/agents/refresh.md): `validate` and `publish`.
- [Curation](docs/agents/curation.md): what the Directory lists, `curation/`.
- [Site](docs/agents/site.md): `apps/site`. A UI change needs `visual:update` before its first push.
- [Contracts and rubrics](docs/agents/contracts.md): versioning, rubrics, JSON Schemas.
- [Layers](docs/agents/layers.md): a new package or an import across packages.
- [Gates and licenses](docs/agents/gates.md): a failing gate, a new dependency, third-party files, CI.

## Code

- Validate where data enters and where a wrong value loses data or breaks security. Inside, trust the types: no guard for impossible cases.
- Never swallow an error or hide it behind a default.
- One job per function, module and file. Never name one `utils`, `helpers`, `common`, `misc` or `shared`.
- Tested code takes time, randomness and I/O as parameters.
- Comment only why, in one line.
- Fix a red `main` before anything else merges.

## Tests

- Do not add tests by default. Add one only when a silent failure would be costly, nothing else catches it, it fails with the change reverted, its expected values are hardcoded (never computed by production code, locale files or mocks), and it runs at the layer that owns the behavior ([Testing](https://github.com/LandinHaus/handbook/blob/main/docs/testing.md#when-to-add-a-test)).
- Never test copy, translations, CSS classes, constants, third-party libraries, private state, timing or call counts. Delete such a test when you touch it.

## Public content

Commits, branches, pull requests, docs, comments, `REUSE.toml`, the method page and issue forms are public.

- Name no private repository, and nothing of private planning: no URL, issue number, decision id, board name or document.
- No decision or approval wording ("owner decision", "approved", decision dates) and no local paths.
- License, method and policy text states what holds, in a neutral tone.
