---
'@weasel-js/geom': patch
---

`roundRectPath` writes no zero-length edge where the radius is half a side, so a stroked pill or circle marker joins cleanly at its ends.

<!-- entry: fix -->
