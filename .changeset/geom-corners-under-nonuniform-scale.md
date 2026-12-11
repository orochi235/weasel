---
'@weasel-js/geom': patch
---

`transformPath` and `fitPathToRect` draw a polygon's round and beveled corners as the curves a nonuniform scale or shear makes of them, so a resized shape keeps its silhouette and fits its target box; a rotation or uniform scale still scales the corner radii.

<!-- entry: fix visual -->
