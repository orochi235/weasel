---
'@weasel-js/geom': patch
---

`drapeBand` covers only the stretches within the radius, leaving out the middle of a long edge between two selected anchors, follows a segment curved since it was measured, and draws nothing at a radius of zero.

<!-- entry: fix visual -->
