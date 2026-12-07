---
'@weasel-js/geom': patch
---

`cornerShapePoint` returns the frame's start and end exactly at fractions 0 and 1 for a sharp superellipse, rather than a point partway across the corner.

<!-- entry: fix -->
