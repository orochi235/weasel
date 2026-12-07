---
'@weasel-js/geom': patch
---

`pathToCubicContours` drops a rect's sides of no length, as it does a polygon's, so a rect of no width gives two segments and one of no size gives no contour unless `keepDots` keeps it.

<!-- entry: fix -->
