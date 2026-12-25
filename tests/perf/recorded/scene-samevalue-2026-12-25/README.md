# Scene recording's value comparison, 2026-12-25

Scour fix 1775 (D14/D29) made scene recording's `sameValue` answer through `@weasel-js/registry`'s `deepEqual`, so
holes, cycles and symbol keys compare correctly. This measures what that costs, and what deepEqual's quick path
(a bounded recursion over plain, dense, string-keyed values that hands everything else to the full comparison)
won back.

- Node: teitou (Apple M5 Max, 18 threads, Node 26.15.1), `onto do --kind bench --solo`, one job at a time.
- Labels: `base` is main's merge-base 3a94e92f1d222633a3ea3f595103bb83b8af13ab (the old recursive comparer);
  `shipped` is 58dfe803edfec5a2aafa8753e4e2b276821e45f0 (deepEqual behind a flat-object fast path, as the fix first
  landed); `tip` is the synced tree, named in each pass's `conditions.txt`.
- Command, from the repo root:
  `onto do --kind bench --solo --node teitou --out tests/perf/recorded/scene-samevalue-2026-12-25/<pass> -- bash tests/perf/recorded/scene-samevalue-2026-12-25/run.sh <pass> base:<sha> shipped:<sha> tip:tree`
- `bench.mjs`: `sameValue` alone (ns/call, median of 40 batches of 100,000 calls), and a `scene.batch` writing each
  of 300 nodes (ms/batch, median of 40): `setPose` to a moved or an equal pose, `update({ data })` to nested data
  changed at one leaf or to an equal copy. Nested data is 15 containers: objects, arrays of numbers and strings,
  and an array of 8 point objects.
- `digest.mjs <pass>/teitou` prints the median across the 5 interleaved rounds. Every figure below is measured.

`teitou-1/` timed the quick path's first form (tip 4571b7c983); `teitou-2/` the final one (tip 7b363f57c2).
`bench-samevalue-2.log` is the earlier micro run on teitou behind 20db90111c's commit message (different
payloads, its own harness).

teitou-2, medians of 5 rounds:

| figure | base | shipped | tip |
|---|---|---|---|
| sameValue, same ref (ns) | 1.5 | 1.9 | 1.7 |
| sameValue, equal pose (ns) | 86.0 | 147.9 | 116.7 |
| sameValue, moved pose (ns) | 41.7 | 74.5 | 42.1 |
| sameValue, equal nested data (ns) | 730.9 | 5169.0 | 2113.4 |
| batch of 300 setPose, moved (ms) | 0.115 | 0.130 | 0.123 |
| batch of 300 setPose, equal (ms) | 0.053 | 0.059 | 0.048 |
| batch of 300 update(data), changed leaf (ms) | 0.882 | 1.542 | 1.077 |
| batch of 300 update(data), equal (ms) | 0.374 | 1.685 | 0.743 |

What is left over base is the price of correctness: deciding that two containers are *equal* needs to know neither
holds an enumerable symbol key or a key the other lacks, and JavaScript answers that only through
`Object.getOwnPropertySymbols` and `Object.getOwnPropertyNames`, an allocation each per container. A difference is
answered without them, which is why a moved pose costs what it did. Pose writes are within noise of base.
