#!/bin/sh
# Takes the visual screenshots in the Playwright image of CI's visual job, so they match the ones CI compares.
set -eu
root="$(cd "$(dirname "$0")/../../.." && pwd)"
shots=apps/site/e2e/__screenshots__

if command -v podman >/dev/null; then
  engine=podman
elif command -v docker >/dev/null; then
  engine=docker
else
  echo "visual:update: needs podman or docker; without either, the visual job of CI is the check" >&2
  exit 2
fi

# The visual job of ci.yml pins the image; this reads it there, so the two cannot drift.
image="$(sed -n 's/^ *image: *\(mcr\.microsoft\.com\/playwright:[^ ]*\) *$/\1/p' "$root/.github/workflows/ci.yml")"
if [ -z "$image" ]; then
  echo "visual:update: no Playwright image in .github/workflows/ci.yml" >&2
  exit 1
fi

mkdir -p "$root/$shots"
# The checkout is copied without node_modules, as the host's hold binaries of another platform; CI runs on x64.
"$engine" run --rm --platform linux/amd64 \
  -v "$root:/src:ro,z" -v "$root/$shots:/work/$shots:z" -w /work \
  "$image" bash -euo pipefail -c '
shots=$1
trap "chown -R --reference=$shots $shots" EXIT
tar -C /src --exclude=node_modules --exclude=./.git --exclude="./$shots" --exclude=./apps/site/data \
  --exclude=./apps/site/dist --exclude=./apps/site/test-results -cf - . | tar --no-same-owner -xf -
npm install --global --silent "$(node -p "require(\"./package.json\").packageManager")"
pnpm install --frozen-lockfile --ignore-scripts
cp -R apps/site/fixtures/data apps/site/data
pnpm --filter @directory/site run build
pnpm --filter @directory/site run visual --update-snapshots
' visual-update "$shots"
