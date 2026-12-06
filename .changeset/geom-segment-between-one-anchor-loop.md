---
'@weasel-js/geom': patch
---

`segmentBetween` answers the closing curve of a one-anchor loop, so an `onPath` constraint on that loop survives an unrelated edit in `constrainPathsEdit`.

<!-- entry: fix -->
