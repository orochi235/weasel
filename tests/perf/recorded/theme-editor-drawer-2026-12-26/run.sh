#!/usr/bin/env bash
# Times tests/perf/theme-editor-drawer.ts against three versions of the theme editor's and the theme engine's sources,
# taking turns in one job on one node: main as the drawer fix branch found it (36abbf2ca7), the fix branch
# (06fcbefd01), and the tree as synced (the ramp memo on top). Run from the repo root as
#   onto do --kind bench --out tests/perf/recorded/theme-editor-drawer-2026-12-26 -- \
#     bash tests/perf/recorded/theme-editor-drawer-2026-12-26/run.sh
# The source directories are swapped in place and restored on exit; only the results stay.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(git rev-parse --show-toplevel)"
out="$here/$(hostname -s)"
runs="${RUNS:-5}"
dirs=(apps/theme-editor/src packages/theme/src packages/registry/src)
sha_main=36abbf2ca7
sha_branch=06fcbefd01
keep="$(mktemp -d)"
mkdir -p "$out"
for d in "${dirs[@]}"; do mkdir -p "$keep/synced/$d"; cp -R "$root/$d/." "$keep/synced/$d"; done
for side in main branch; do
  mkdir -p "$keep/$side"
  sha_var="sha_$side"
  git -C "$root" archive "${!sha_var}" "${dirs[@]}" | tar -x -C "$keep/$side"
done
use() { for d in "${dirs[@]}"; do rm -rf "$root/$d"; mkdir -p "$root/$d"; cp -R "$keep/$1/$d/." "$root/$d"; done; }
trap 'use synced; rm -rf "$keep"' EXIT

cd "$root"
{
  echo "start: $(date -u +%FT%TZ)"
  echo "synced tree: $(git rev-parse HEAD) dirty-paths: $(git status --porcelain | wc -l | tr -d ' ')"
  echo "cpu: $(sysctl -n machdep.cpu.brand_string) ($(sysctl -n hw.ncpu) threads)"
  echo "node: $(node -v)"
} > "$out/conditions.txt"

order=(main branch synced)
for i in $(seq 1 "$runs"); do
  # Each round starts one side later, so a drift in the machine reaches every side.
  for k in 0 1 2; do
    side="${order[$(( (i + k) % 3 ))]}"
    use "$side"
    echo "$side $i: load $(sysctl -n vm.loadavg)" >> "$out/conditions.txt"
    WEASEL_PERF_OUT="$out/$side-$i.json" node --import ./tests/perf/bench/node-hooks.mjs tests/perf/theme-editor-drawer.ts
  done
done
echo "end: $(date -u +%FT%TZ)" >> "$out/conditions.txt"
