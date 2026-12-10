---
"@weasel-js/geom": patch
---

The region hit tests read a path's fill as its fill rule resolves it, so a contour that bounds no edge of the fill no longer decides them.

A same-direction contour nested under `nonzero` no longer keeps `pathContainsRect` and `pathContainsPolygon` from containing the region around it, and two coincident contours under `evenodd`, which fill nothing, no longer meet a region in `pathIntersectsRect`, `pathIntersectsPolygon`, or a filled `polygonIntersectsPath`.

<!-- entry: fix -->
