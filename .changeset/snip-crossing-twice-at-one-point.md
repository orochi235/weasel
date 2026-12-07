---
'@weasel-js/geom': patch
---

`snipPathByPolyline` splits a stroke once at a point the cut crosses more than once, rather than returning overlapping copies of the opened contour.

<!-- entry: fix -->
