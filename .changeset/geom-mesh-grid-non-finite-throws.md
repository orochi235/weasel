---
"@weasel-js/geom": patch
---

`meshGridOver`, `meshGridFrom`, `clothOver`, and `resizeCloth` throw a `RangeError` for a row or column count that is not finite.

<!-- entry: fix -->
