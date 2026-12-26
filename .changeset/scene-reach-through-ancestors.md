---
'@weasel-js/core': major
---

`changesSince` and `childrenVersion` reach a node deriving from a container when anything at any depth under that container changes, not only its direct children, so a derivation reading through `DerivedDep.children` is redrawn. A change now climbs its ancestors: measured on teitou (5 runs a side, `tests/perf/scene/changes-reach.bench.ts`), 1,000 connectors over marks go from 0.032 to 0.050 ms, and a flat scene is unchanged.

<!-- entry: fix -->
