---
'@weasel-js/geom': patch
---

`trianglesToPath`, the knife, and the path booleans handle contours of hundreds of thousands of points without throwing a `RangeError`.

<!-- entry: fix -->
