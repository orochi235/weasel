---
"@weasel-js/geom": patch
---

`portControls`, `portCurvePoints`, and `cubicPointAt` from `@weasel-js/geom/nd` throw a `RangeError` when their points or normals differ in dimension.

<!-- entry: fix -->
