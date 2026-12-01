---
'@weasel-js/geom': patch
---

Growing a region no longer hangs on a path holding a closed out-and-back curve. `outsideSide` answers `null` for a contour whose longest segment has no tangent at its middle.

<!-- entry: fix -->
