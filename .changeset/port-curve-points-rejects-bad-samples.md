---
'@weasel-js/geom': patch
---

`portCurvePoints` throws a `RangeError` for a sample count that is not a non-negative integer, rather than hanging on an infinite one.

<!-- entry: fix behavior -->
