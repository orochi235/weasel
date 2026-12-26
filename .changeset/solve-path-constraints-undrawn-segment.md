---
'@weasel-js/geom': patch
---

`solvePathConstraints` leaves out an `onPath` whose two anchors no segment joins, and reports it with `converged: false`

It no longer converges on a chord the path does not draw.

<!-- entry: fix -->
