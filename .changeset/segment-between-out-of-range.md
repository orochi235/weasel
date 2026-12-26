---
'@weasel-js/geom': patch
---

`segmentBetween` answers null for an index the path has no anchor at, rather than a segment to its end

A link between two paths no longer reads as a segment of one of them when an index past its anchors is passed.

<!-- entry: fix -->
