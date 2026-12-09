---
'@weasel-js/geom': patch
---

A tween from an open contour to a closed one grows its seam shut smoothly.

Every step between the two shapes is open, so the closed shape's own closing segment closes the seam rather than a stroke appearing halfway.

<!-- entry: fix visual -->
