---
'@weasel-js/geom': patch
---

`reversePath` keeps the corner spec on the end anchor of a contour closed by its own segment back onto its start, where the reversed contour took the start's spec there and the closing anchor's was lost.

<!-- entry: fix -->
