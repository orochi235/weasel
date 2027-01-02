---
'@weasel-js/core': major
'@weasel-js/geom': major
---

Knife detects crossings on the curves themselves so it can cut small lobes and loops.

This is a breaking API change. Remove the options argument from `splitPathBySegment` and `splitPathByPolyline`, and remove imports of `SplitBySegmentOptions`. Knife no longer uses a flattening tolerance to find crossings.

<!-- entry: fix breaking -->
