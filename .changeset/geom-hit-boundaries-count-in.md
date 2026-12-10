---
"@weasel-js/geom": patch
---

A polygon path's hit tests count its outline in, as a rect path's do, so a box flush with a shape's edge is contained in it.

`pathContainsPoint`, `pathContainsRect`, `pathContainsPolygon`, `pathIntersectsRect`, `pathIntersectsPolygon`, `polygonContainsPath`, and `polygonIntersectsPath` answer the same for a rect path and the same square as a polygon, and a lasso meets a stroke lying along its edge.

<!-- entry: fix -->
