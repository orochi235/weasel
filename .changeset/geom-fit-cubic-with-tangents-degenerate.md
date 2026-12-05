---
'@weasel-js/geom': patch
---

`fitCubicWithTangents` throws a `RangeError` for no samples or a `passes` that is not a whole number of at least 0, where it returned undefined control points or never returned. A fit whose two handle lengths cannot be told apart, such as an out-and-back run with one interior sample, takes the least-norm lengths that fit the samples rather than handles of no length.

<!-- entry: fix -->
