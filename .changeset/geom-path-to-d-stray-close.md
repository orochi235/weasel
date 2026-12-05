---
'@weasel-js/geom': patch
---

`pathToD` writes nothing for a close with no subpath open, where a leading close exported as `M0 0Z` and drew a dot under a round cap, and opens at the path's origin only before its first drawing command. `forEachSegment` keeps the pen at the start it is given through such a close, rather than moving it to (0, 0).

<!-- entry: fix -->
