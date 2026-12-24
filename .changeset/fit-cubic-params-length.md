---
"@weasel-js/geom": patch
---

`fitCubicWithTangents` throws a `RangeError` when `params` does not hold one value per sample, rather than fitting arbitrary handles.

<!-- entry: fix -->
