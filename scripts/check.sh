#!/bin/sh
# Runs every gate of the repository: the npm tools of package.json and the tools of tools/requirements.txt.
set -eu
cd "$(dirname "$0")/.."

if ! command -v uvx >/dev/null; then
  echo "check: uvx is missing (https://docs.astral.sh/uv/)" >&2
  exit 2
fi

step() {
  echo "==> $1"
  shift
  "$@"
}

tool() {
  uvx --constraints tools/requirements.txt "$@"
}

# knip loads the site's Vite config, which reads the data folder; an existing folder stays as it is.
if [ ! -e apps/site/data ]; then
  step "site data: copy the fixtures" cp -R apps/site/fixtures/data apps/site/data
fi

step typecheck pnpm run typecheck
step lint pnpm run lint
step format pnpm run format:check
step test pnpm run test
step changed-coverage node scripts/changed-coverage.ts
step knip pnpm run knip
step jscpd pnpm run jscpd
step licenses pnpm run licenses
step rubric-lock pnpm run rubric-lock
step audit pnpm audit --audit-level high
# One process: a process pool needs semaphores that some sandboxes do not grant.
step reuse tool --from reuse --with charset-normalizer reuse --no-multiprocessing lint
# In CI the reusable gates workflow runs actionlint and zizmor, each once and at its own pinned version; typos runs locally only.
if [ -n "${CI:-}" ]; then
  echo "==> typos, actionlint, zizmor: skipped in CI (the gates workflow runs actionlint and zizmor; typos is a local check)"
  echo "check: all gates passed"
  exit 0
fi
step typos tool typos
# actionlint fails when there is no workflow to read.
if [ -d .github/workflows ]; then
  step actionlint tool --from actionlint-py actionlint
else
  echo "==> actionlint: skipped, no .github/workflows"
fi
# Online audits run when GH_TOKEN is set; otherwise zizmor runs the offline ones.
step zizmor tool zizmor .
echo "check: all gates passed"
