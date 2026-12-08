---
'@weasel-js/geom': patch
---

`segmentAt` hits a segment near its end whenever the press itself is farther than the tolerance from the segment's anchors, rather than refusing it because the nearest point on the segment is close to one.

<!-- entry: fix -->
