---
'@weasel-js/geom': patch
---

`solveConstraints` slides an `onPath` anchor away from an end of its segment where that end has no handle, so one that starts there can still meet another constraint further along.

<!-- entry: fix -->
