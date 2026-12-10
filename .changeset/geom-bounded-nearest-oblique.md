---
'@weasel-js/geom': patch
---

`nearestInSpan` returns the nearest point of a bounded face whose directions are oblique or repeated, so a snap to such a face lands at its true nearest point and accepts every point it covers.

<!-- entry: fix -->
