---
'@weasel-js/geom': patch
---

An offset outline far from 0 keeps its corners as corners: `offsetCornerTraces` measures each trace from an origin, so its cut is exact rather than rounded to float32.

<!-- entry: fix -->
