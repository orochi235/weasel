---
'@weasel-js/geom': patch
---

An `onPath` naming its segment's anchors against the way the path runs is measured on the curve drawn

`unsatisfiedPathConstraints` and `solvePathConstraints` read the segment's handles, and its ends' projections, in the order the path runs them, so a reversed pair no longer measures the chord.

<!-- entry: fix -->
