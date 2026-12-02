---
'@weasel-js/geom': patch
---

An anchor edit that moves a path with no origin far from 0 keeps its points exact. `anchorsToPath` measures the result from an origin of its own when the path it reshapes has none.

<!-- entry: fix -->
