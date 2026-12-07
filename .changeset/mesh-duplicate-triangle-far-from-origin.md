---
'@weasel-js/geom': patch
---

`trianglesToPath` counts a triangle given twice in opposite winding as one triangle far from the origin too, rather than letting the two cancel to nothing.

<!-- entry: fix -->
