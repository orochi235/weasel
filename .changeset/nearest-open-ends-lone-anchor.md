---
'@weasel-js/geom': patch
---

`nearestOpenEnds` counts a lone anchor as an open end, as `subpathEndAt` does. Joining two paths at their nearest ends can join onto a lone point.

<!-- entry: fix -->
