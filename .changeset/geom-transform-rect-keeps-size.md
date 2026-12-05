---
'@weasel-js/geom': patch
---

`transformPath` scales a rect's width and height directly under an axis-aligned map, where it differenced the mapped edges and a far-out rect could lose its size to rounding.

<!-- entry: fix -->
