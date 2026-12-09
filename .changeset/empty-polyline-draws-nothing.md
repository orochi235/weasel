---
'@weasel-js/geom': patch
---

`polylineFromPoints([])` returns a path that draws nothing, which bounds skip, rather than a point at the origin.

<!-- entry: fix -->
