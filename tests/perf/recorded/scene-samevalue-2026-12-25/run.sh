#!/usr/bin/env bash
# Times bench.mjs at each <label>:<sha> given, and at the synced tree as `<label>:tree`, ROUNDS times,
# interleaved, one fresh process per run, on one node. Run from the repo root as
#   onto do --kind bench --solo --expect 10m -- \
#     bash tests/perf/recorded/scene-samevalue-2026-12-25/run.sh <pass> <label>:<sha|tree> ...
# Each run appends one JSON record to <pass>/<node>/runs.jsonl beside this script (or under OUT).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
root="$(git rev-parse --show-toplevel)"
pass="$1"; shift
out="${OUT:-$here}/$pass/$(hostname -s)"
trees="$root/.bench-trees"
rounds="${ROUNDS:-5}"
mkdir -p "$out" "$trees"
cleanup() {
  for t in "$trees"/*; do [ -d "$t" ] && git -C "$root" worktree remove --force "$t" || true; done
  rm -rf "$trees"
}
trap cleanup EXIT

{
  echo "start: $(date -u +%FT%TZ)"
  echo "synced tree: $(git -C "$root" rev-parse HEAD) dirty-paths: $(git -C "$root" status --porcelain | wc -l | tr -d ' ')"
  echo "cpu: $(sysctl -n machdep.cpu.brand_string) ($(sysctl -n hw.ncpu) threads, $(( $(sysctl -n hw.memsize) / 1073741824 )) GB)"
  echo "node: $(node -v)"
  echo "rounds: $rounds batches: ${BATCHES:-40}"
} > "$out/conditions.txt"

dir_of() { if [ "$1" = tree ]; then echo "$root"; else echo "$trees/$1"; fi; }
for pair in "$@"; do
  sha="${pair##*:}"
  [ "$sha" = tree ] && continue
  git -C "$root" cat-file -e "$sha^{commit}" 2>/dev/null || git -C "$root" fetch --quiet origin
  git -C "$root" worktree add --detach --force "$trees/$sha" "$sha" > /dev/null
  cp "$root/tests/perf/bench/node-hooks.mjs" "$trees/$sha/tests/perf/bench/node-hooks.mjs"
done

n=$(( rounds * $# )); i=0
for r in $(seq 1 "$rounds"); do
  for pair in "$@"; do
    label="${pair%%:*}" sha="${pair##*:}" dir="$(dir_of "${pair##*:}")"
    i=$(( i + 1 ))
    load="$(sysctl -n vm.loadavg)"
    rec="$(cd "$dir" && LABEL="$label" node --no-warnings --import ./tests/perf/bench/node-hooks.mjs "$here/bench.mjs")"
    printf '{"round":%d,"sha":"%s","load":"%s","at":"%s","result":%s}\n' \
      "$r" "$sha" "$load" "$(date -u +%FT%TZ)" "$rec" >> "$out/runs.jsonl"
    echo "$i/$n $label r$r $rec"; echo "onto: progress $i/$n" >&2
  done
done
echo "end: $(date -u +%FT%TZ)" >> "$out/conditions.txt"
