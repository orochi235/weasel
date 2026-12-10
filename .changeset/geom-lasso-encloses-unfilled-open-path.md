---
"@weasel-js/geom": minor
"@weasel-js/core": patch
---

An enclosing lasso takes an unfilled open path whose drawn line it encloses, even where the edge a fill would close it with runs outside.

`polygonContainsPath` takes `filled`, as `polygonIntersectsPath` does: with `filled: false` an open subpath is only its drawn line. It defaults to true.

<!-- entry: fix api -->
