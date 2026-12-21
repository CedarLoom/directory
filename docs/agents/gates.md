# Gates and licenses

The test coverage floors, the security gates with their local counterparts, and the license rules. Read it when a gate fails, before adding a dependency, a third-party file or icon, and before changing `.github/workflows/ci.yml`, `.github/dependency-review-config.json` or `apps/collector/src/license-templates.json`.

Coverage has floors, which `pnpm run test` (vitest with v8 coverage) and the check script enforce. `thresholds` in [vitest.config.ts](../../vitest.config.ts) holds floors for lines, branches, functions and statements per package and for `scripts/`; the site counts its `.ts` modules, as the story and browser tests run its `.tsx` components. The floors are fixed: 80 percent, 70 for branches; a package below that has its measured value rounded down to a multiple of 5 until it reaches them ([Testing](https://github.com/LandinHaus/handbook/blob/main/docs/testing.md#coverage)). `node scripts/changed-coverage.ts` (`changedLineFloor`, 80 percent) fails when fewer of the coverable lines changed since the base commit (as for `rubric-lock`) ran in the tests; it reads `git diff`, so a file counts once git tracks it. A test written only to reach a floor is not added.

The Python-packaged gate tools (typos, reuse, actionlint, zizmor) run through `uvx` with the versions of [tools/requirements.txt](../../tools/requirements.txt). In CI, `pnpm run check` runs reuse only; the reusable gates workflow runs actionlint and zizmor, and typos runs locally only.

## Security gates

CodeQL runs as GitHub's code scanning default setup. Dependency review runs on each pull request in the gates workflow, with the license lists of [.github/dependency-review-config.json](../../.github/dependency-review-config.json) passed as inputs in [ci.yml](../../.github/workflows/ci.yml): change both places together. `pnpm run check` runs these local counterparts before a push:

| Gate                               | Local counterpart                                                                                                                                                                                                                                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CodeQL for workflows               | actionlint and zizmor                                                                                                                                                                                                                                                                                         |
| CodeQL for TypeScript              | Oxlint with typed rules (`oxlint-tsgolint`) as errors and `tsc` strict                                                                                                                                                                                                                                        |
| Dependency review, vulnerabilities | `pnpm audit --audit-level high`                                                                                                                                                                                                                                                                               |
| Dependency review, licenses        | `pnpm run licenses`: [scripts/licenses.ts](../../scripts/licenses.ts) checks every dependency of every workspace package installed for the current platform (`pnpm licenses list --recursive`) against the allow-list in [.github/dependency-review-config.json](../../.github/dependency-review-config.json) |

## Dependencies

Reuse in this order: code the repository has (extend it, never a parallel version; abstract at the second caller, not the first), the standard library or platform, an installed dependency, a maintained package (recent releases, a license the project allows, a size that fits; name it and why in the pull request), own code. A few own lines beat a new dependency.

## Licenses

[REUSE.toml](../../REUSE.toml) maps every path: everything own (code, site text, records, rubrics and curation files) MIT, the SPDX License List data (license templates, license names, exception ids and the ids in the generated schemas) CC-BY-3.0, while the CedarLoom icon, the Albert Sans files and their license come from `@cedarloom/brand` with their own licenses. Third-party icons are used with credit: the GitHub Octicons paths of the repository link (MIT, copyright GitHub Inc.) carry a credit comment in `apps/site/src/layout/RepoWidget.tsx` and their own `REUSE.toml` annotation. A license text goes into `LICENSES/` with the first file that uses it.

The values of `apps/collector/src/license-templates.json` are license texts of their stewards and are replaced only as a whole from a newer list version, never edited. The list version in the comment of `apps/collector/src/license-text.ts` and in the `REUSE.toml` comment of that file moves with it.

The packages in `allow-dependencies-licenses` of [.github/dependency-review-config.json](../../.github/dependency-review-config.json) and `license-allow-packages` of [ci.yml](../../.github/workflows/ci.yml) pass the license gates by name, whatever their version: `@cedarloom/brand` (1.0.0 MIT AND OFL-1.1 AND LicenseRef-Brand: our own package, with MIT code, the OFL Albert Sans font and the CedarLoom brand marks), argparse (2.0.1 Python-2.0, 3.0.4 PSF-2.0) and caniuse-lite (CC-BY-4.0). When a change moves one of them to another version, check that its license is still the one named here.
