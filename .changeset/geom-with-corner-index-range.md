---
'@weasel-js/geom': patch
---

`withCorner` throws a `RangeError` for an index that numbers none of the path's anchors, rather than padding its corner list without end for `Infinity`.

<!-- entry: fix behavior -->
