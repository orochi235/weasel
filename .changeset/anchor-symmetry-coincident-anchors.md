---
'@weasel-js/geom': patch
---

`anchorSymmetry` pairs a path whose subpaths meet at a point its transform maps onto itself, such as two mirrored strokes sharing a point on the axis, rather than answering `null`.

<!-- entry: fix -->
