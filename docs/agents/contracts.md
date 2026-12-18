# Contracts and rubrics

How a released rubric stays unchanged and how the generated JSON Schemas are rewritten. Read it before changing `packages/contracts`, `packages/scoring` or `rubrics/`.

A released rubric in `rubrics/<kind>/<version>.json` never changes: a new weight, threshold or measurement is a new version file with its content hash added to `rubrics/lock.json`. The scoring tests fail on a released file that differs from its hash, the collector tests on a file under `rubrics/` that the lock does not hold with its hash, and `pnpm run rubric-lock` on an entry of the lock of the base commit that the current lock changes or drops (an added entry passes). The base commit is where the branch left `origin/main`; on a commit `origin/main` already holds, HEAD while tracked files hold uncommitted changes, else its first parent, as without `origin/main` (in CI the base branch of a pull request).

`pnpm run test -u` rewrites the generated JSON Schemas in `packages/contracts/schemas/v1` after a schema change; commit them with it. The golden test fails on any difference.

Versioning: a change to a v1 field that a reader of the earlier contract would refuse, or that refuses a value the earlier contract accepted, needs a new `schemaVersion`; a collector change in what a signal measures needs a new rubric version. Both hold from the first published data on; until then the v1 contract and what a signal measures change in place. Once published, a new kind, or a new version of a file `collect` reads from the published data, is undone forward, not by a plain revert of its code ([Refresh and publish](refresh.md)).
