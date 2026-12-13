#!/bin/sh
# Takes the visual screenshots from the screenshots artifact of a failed CI run, rendered in the image CI compares in.
set -eu
root="$(cd "$(dirname "$0")/../../.." && pwd)"
shots=apps/site/e2e/__screenshots__
run="${1:-}"

case "$run" in
  '' | *[!0-9]*)
    echo "visual:pull: usage: pnpm --filter @directory/site run visual:pull <run id>" >&2
    exit 64
    ;;
esac
if ! command -v gh >/dev/null; then
  echo "visual:pull: needs the GitHub CLI gh (https://cli.github.com/)" >&2
  exit 2
fi

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
gh run download "$run" --name screenshots --dir "$work/artifact"

# The artifact's own __screenshots__ folder holds the checkout's baselines: test-results holds every changed render.
find "$work/artifact" -path '*/test-results/*' -name '*-actual.png' >"$work/actual"
if [ ! -s "$work/actual" ]; then
  echo "visual:pull: the screenshots artifact of run $run holds no -actual.png in test-results" >&2
  exit 1
fi
sed 's|.*/||' "$work/actual" | sort >"$work/names"
if grep -Ev '^[A-Za-z0-9-]+-actual\.png$' "$work/names" >&2; then
  echo "visual:pull: unexpected file names above, nothing copied" >&2
  exit 1
fi
if uniq -d "$work/names" | grep . >&2; then
  echo "visual:pull: more than one render of the names above, nothing copied" >&2
  exit 1
fi

mkdir -p "$root/$shots"
while IFS= read -r actual; do
  name="$(basename "$actual" -actual.png)"
  cp "$actual" "$root/$shots/$name.png"
  echo "$shots/$name.png"
done <"$work/actual"
