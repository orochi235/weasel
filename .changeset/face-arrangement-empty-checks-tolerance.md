---
'@weasel-js/geom': patch
---

`pathFaceArrangement` throws a `RangeError` for a `flattenTolerance` that is not a positive finite number when given no paths too, as it does for any other input.

<!-- entry: fix -->
