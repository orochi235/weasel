---
'@weasel-js/geom': patch
---

A tween between an open contour and a closed one keeps the contour open at every step between the two shapes, so the closed shape's own closing segment grows its seam shut rather than a closing stroke appearing halfway.

<!-- entry: fix visual -->
