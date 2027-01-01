#!/bin/sh
# Run from the repository root on a node. Bundles packages/renderer/src/kindPaints.bench.ts from this tree (after) and from
# a copy of it with base.patch undone (before), then runs both, and the before tree again as a control, in turning order.
set -e
D=tests/perf/recorded/paint-kind-programs-2026-12-31
B=$(pwd)/.bench-base
rm -rf "$B" && mkdir "$B"
rsync -a --exclude node_modules --exclude dist packages "$B/"
cp tsconfig*.json package.json "$B/"
ln -s "$(pwd)/node_modules" "$B/node_modules"
(cd "$B" && patch -R -p1 --forward < "$OLDPWD/$D/base.patch")
bundle() { (cd "$1" && "$2/node_modules/.bin/esbuild" packages/renderer/src/kindPaints.bench.ts --bundle --platform=node --format=esm --tsconfig=tsconfig.json --metafile="$2/$D/$3.meta.json" --outfile="$2/$D/$3.mjs"); }
R=$(pwd)
bundle "$R" "$R" after
bundle "$B" "$R" before
rm -rf "$B"
cd "$D"
grep -c 'PROGRAMS_HELD' before.mjs after.mjs || true
run() { node "$1.mjs" --label "$2" --out runs.jsonl; }
for i in 1 2 3 4; do
  run before before; run after after; run before control
  run after after; run before control; run before before
  run before control; run before before; run after after
done
rm -f before.mjs after.mjs *.meta.json
node summary.mjs runs.jsonl
