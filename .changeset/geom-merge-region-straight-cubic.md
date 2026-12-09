---
'@weasel-js/geom': patch
---

`mergeRegion` treats a cubic whose handles lie on its chord as the straight edge it draws, so an edge written once as a line and once as such a curve appears once in the outline.

<!-- entry: fix -->
