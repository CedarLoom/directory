# AGENTS.md

## Commands

Node.js 26, pnpm 12 and uv. Install with `pnpm install --frozen-lockfile --ignore-scripts`.

- `pnpm run check`: every gate ([scripts/check.sh](scripts/check.sh)), the one to run before a push.
- Single gates, each as `pnpm run <name>`: `typecheck`, `lint`, `format:check` (`format` writes), `test`, `knip`, `jscpd`, `licenses`, `rubric-lock`. Keep `run`: `pnpm licenses` alone is pnpm's built-in command.
- `pnpm --filter @directory/collector collect --dry-run` reads the sources, the MCP Registry and GitHub and prints the run report as JSON, the summary on stderr; `--out <folder>` instead writes every record, score history, popularity file and `index.json` of the run into a folder, and `--previous <folder>` reads the published data folder for its unchanged bytes. `GITHUB_TOKEN` is required, as the GitHub GraphQL API refuses anonymous requests; behind a proxy, set `NODE_USE_ENV_PROXY=1`. With `GEMINI_API_KEY` set, `collect` also writes each record's `summary`: it reads the item's README (its SKILL.md for a skill, its own file for an agent or output style), cuts it to 8,000 UTF-8 bytes, reuses the summary of the `--previous` record when that text's hash, the model and the prompt version (`promptVersion` in `apps/collector/src/item-summaries.ts`, raised with each change to the system prompt) are unchanged and otherwise asks the Gemini API (`generateContent`, the key in the `x-goog-api-key` header), one request at a time and at most 10 a minute to stay under the free tier's limit; `SUMMARY_MODEL` names the model (`gemini-3.1-flash-lite` when unset) and `SUMMARY_MAX_CALLS` caps the items sent to the model in a run (50 when unset), each with up to two retries, so at most three requests per item. An answer that is blocked, cut at the output cap, empty or fails the summary contract leaves the item without a summary and its record with `droppedSummary` (the model, the prompt version and the source text's hash), so the same text goes to the same model with the same prompt again only once one of them changes. Any failed request ends the step's requests for the run, never the run: a rate limit answer (429), another error status after the retries, a timeout, a network error or an answer of an unknown shape. Past the cap and after such a failure, a record whose source text is unchanged keeps the summary of its `--previous` record, and one whose text changed loses it; in a run without the key, which reads no source text, each record keeps it. The run report's `summaries` counts what the step did, why it stopped (`stopped`) and the HTTP status of the answer that stopped it (`status`).
- The refresh runs three steps from the repository root, with `node` rather than `pnpm`, whose script banner would land in the report: `node apps/collector/src/index.ts collect --out <candidate> --previous <published> > report.json`; then `validate --candidate <candidate> --report report.json --published <published>`, which exits 65 on a refusal (a file over its size cap, against its contract or at a path its kind and id do not name, an index row without its record, item counts per kind that differ from the run report, a rubric file missing from its lock, more than 20 percent and more than 2 of the published items of a kind gone, so a kind of up to 10 items may lose 2 in a run, or every published item of a kind gone, however few; an edited released rubric already stops every command when the scoring package loads); `--allow-removals <kinds>` (repeatable or a comma list) accepts such a loss in those kinds for an intended removal and logs each such loss as `validate: accepted:`, and the scheduled run never sets it, while a manual run of the Refresh workflow passes it with the kinds of its `removal-kinds` input when its `allow-removals` input is on; then `publish --candidate <candidate> --report report.json --data <published>`, which writes the changed files, `meta.json`, `departures.json` and the MIT text as `LICENSE`, removes the published files the run drops and commits them in the git work tree of `<published>` without pushing. The daily [Refresh workflow](.github/workflows/refresh.yml) runs the three steps, pushes the published folder to the orphan `data` branch, which its first run creates, and deploys the site, whose Pages build reads that branch outside pull requests.
- `curation/exclusions.json` holds the HMAC-SHA-256 of each excluded id, never the id, as earlier published data would let anyone match a plain hash. `collect` and `publish` read the key from the environment variable `EXCLUSIONS_KEY`, which a scheduled refresh sets from the secret `EXCLUSIONS_KEY` that its `collect` and `publish` jobs read in the `refresh` environment. When the file holds entries, they exit 64 without the key, with a key under 32 bytes (make one with `openssl rand -hex 32`), without `keyCheck` or with a key whose hash of the text `exclusions` differs from `keyCheck`; a file without entries needs no key. `pnpm --silent --filter @directory/collector hash-exclusion '<id>'`, with the id copied from its record (ids escape `_`, `.` and `/` in names as `_5f`, `_2e` and `_2f`), prints the entry of the id for `hashes` and the `keyCheck` to add with the first entry, both under `EXCLUSIONS_KEY`; it exits 64 on a value that is not an item id exactly as given (an address, a URL, surrounding whitespace or a trailing newline, an empty value) and on a missing or short key or, when the exclusions file (`--exclusions <file>`, by default `curation/exclusions.json`) holds entries, a key whose hash of `exclusions` differs from its `keyCheck`; it then prints nothing on stdout and the error on stderr.
- What `publish` removes: an item excluded in `curation/exclusions.json` by its id, its container or its repository, which `collect` leaves out alike, loses its record and score history. A popularity file holds the star counts of one repository, which every item in it shares, so only the exclusion of that repository removes it, at once and whether its items left earlier or in the same run; an item excluded by its id or container leaves it in place, unless that id is the repository's own (the id of an item at the repository root), which excludes the whole repository. An item that left the index without an exclusion loses its record and keeps its score history for 90 days, so a return within them continues it, and a popularity file that no item in the index points to any more is kept for 90 days alike; `departures.json` dates each kept file by the first published run in which no item in the index uses it, and `publish` removes the file 90 days later. For a history file it also keeps the item's container and repository, read from the departed record, so a later exclusion of either removes the kept history at once. The site build parses only the history and popularity files of the items in `index.json`.
- The site builds from `apps/site/data/v1`, which git ignores: copy `apps/site/fixtures/data` there (`cp -R apps/site/fixtures/data apps/site/data`) before `pnpm run check`, as knip loads the Vite config, which reads it. `pnpm --filter @directory/site run build` writes the static site to `apps/site/dist/client`, served under `BASE_URL` (`/` when unset; GitHub Pages serves it under `/directory/`); with `GITHUB_TOKEN` set, the build reads the repository's star and fork counts for the header once, and without it or when GitHub fails the header links the repository without counts; `run e2e`, `run visual` and `run test-storybook` need the Playwright browsers.
- A released rubric in `rubrics/<kind>/<version>.json` never changes: a new weight, threshold or measurement is a new version file with its content hash added to `rubrics/lock.json`. The scoring tests fail on a released file that differs from its hash, the collector tests on a file under `rubrics/` that the lock does not hold with its hash, and `pnpm run rubric-lock` on an entry of the lock of the base commit that the current lock changes or drops (an added entry passes). The base commit is where the branch left `origin/main`, else the parent commit (on main, and in CI the base branch of a pull request).
- Versioning: a change to a v1 field that a reader of the earlier contract would refuse, or that refuses a value the earlier contract accepted, needs a new `schemaVersion`; a collector change in what a signal measures needs a new rubric version. Both hold from the first published data on; until then the v1 contract and what a signal measures change in place.
- `pnpm run test -u` rewrites the generated JSON Schemas in `packages/contracts/schemas/v1` after a schema change; commit them with it. The golden test fails on any difference.
- The Python-packaged gate tools (typos, reuse, actionlint, zizmor) run through `uvx` with the versions of [tools/requirements.txt](tools/requirements.txt). In CI, `pnpm run check` runs reuse only; the reusable gates workflow runs typos, actionlint and zizmor.

## Before you push

- Run `pnpm run check` after your last edit, right before every push. Never use `--no-verify`.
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

### Layers

| Package              | Layer                  | Holds                                                            | May import               |
| -------------------- | ---------------------- | ---------------------------------------------------------------- | ------------------------ |
| `packages/contracts` | logic: no Node, no DOM | schemas, generated JSON Schemas, canonical JSON and content hash | nothing of the workspace |
| `packages/scoring`   | logic: no Node, no DOM | rubric loader, scorer, fit labeler                               | `contracts`              |
| `apps/collector`     | Node                   | source adapters, HTTP client, analyzers, the command line        | `contracts`, `scoring`   |
| `apps/site`          | DOM                    | the site                                                         | `contracts`, `scoring`   |

Each package's `tsconfig.json` sets the `lib` and `types` of its layer; every logic package includes [packages/contracts/src/zod-globals.d.ts](packages/contracts/src/zod-globals.d.ts), which declares the part of `URL` that zod's types name. The logic packages leave their `*.test.ts` files to the root `tsconfig.json`, which typechecks them with the Node types the test runner needs. The `no-restricted-imports` overrides in [.oxlintrc.json](.oxlintrc.json) refuse Node imports in logic and the site and imports that point up or across.

## Tests

- Do not add tests by default. Add one only when it fails if your change is reverted, hardcodes its expected values (never computed by production code, locale files or mocks), and runs at the single layer that owns the behavior.
- Never test copy or translations, CSS classes, constants, third-party libraries, private state, timing or call counts. When you touch such a test, delete it instead of updating it.
- There are no coverage thresholds.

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

## Gates while the repository is private

On GitHub Free a private repository gets no CodeQL, dependency review or Scorecard. Until the repository is public, these substitutes run in `pnpm run check` and CI:

| Gate                               | Substitute                                                                                                                                                                                                                                                                                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CodeQL for workflows               | actionlint and zizmor                                                                                                                                                                                                                                                                             |
| CodeQL for TypeScript              | Oxlint with typed rules (`oxlint-tsgolint`) as errors and `tsc` strict                                                                                                                                                                                                                            |
| Dependency review, vulnerabilities | `pnpm audit --audit-level high`                                                                                                                                                                                                                                                                   |
| Dependency review, licenses        | `pnpm run licenses`: [scripts/licenses.ts](scripts/licenses.ts) checks every dependency of every workspace package installed for the current platform (`pnpm licenses list --recursive`) against the allow-list in [.github/dependency-review-config.json](.github/dependency-review-config.json) |

## Licenses

[REUSE.toml](REUSE.toml) maps every path: everything own (code, site text, records, rubrics and curation files) MIT, the SPDX License List data (license templates, license names, exception ids and the ids in the generated schemas) CC-BY-3.0, names and logos `LicenseRef-Brand`, the Albert Sans font files in `apps/site/src/fonts/` and their license notice in `apps/site/public/licenses/`, which the site serves and the method page links, OFL-1.1. Third-party icons are used with credit: the GitHub Octicons paths of the repository link (MIT, copyright GitHub Inc.) carry a credit comment in `apps/site/src/layout/RepoWidget.tsx` and their own `REUSE.toml` annotation. A license text goes into `LICENSES/` with the first file that uses it.

The values of `apps/collector/src/license-templates.json` are license texts of their stewards and are replaced only as a whole from a newer list version, never edited. The list version in the comment of `apps/collector/src/license-text.ts` and in the `REUSE.toml` comment of that file moves with it.

The packages in `allow-dependencies-licenses` of [.github/dependency-review-config.json](.github/dependency-review-config.json) pass the license gates by name, whatever their version: argparse (2.0.1 Python-2.0, 3.0.4 PSF-2.0) and caniuse-lite (CC-BY-4.0). When a change moves one of them to another version, check that its license is still the one named here.
