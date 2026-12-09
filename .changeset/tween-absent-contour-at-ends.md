---
'@weasel-js/geom': patch
---

`tweenPaths` and `prepareTween` leave out a contour only one shape has at the end that lacks it, so the first and last steps are exactly the two shapes rather than carrying a collapsed contour at a point.

<!-- entry: fix -->
