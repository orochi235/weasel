#!/usr/bin/env bash
# Times geom's path booleans against another commit's, both copies in one process.
# usage: scripts/bench-geom-booleans.sh <base sha>
set -euo pipefail
cd "$(dirname "$0")/.."
base=packages/geom/bench-base
trap 'rm -rf "$base"' EXIT
rm -rf "$base" && mkdir -p "$base"
git archive "$1" packages/geom/src | tar -x -C "$base" --strip-components=2
npx tsx --tsconfig tsconfig.base.json packages/geom/src/booleans/pathBooleans.bench.ts "$PWD/$base/src" "$PWD/packages/geom/src"
