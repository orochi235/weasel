---
'@weasel-js/geom': patch
---

`bendSegmentSymmetric` answers `false` for a grip naming a subpath or anchor the set no longer has, as `bendSegment` does, rather than throwing or bending another subpath's segment.

<!-- entry: fix -->
