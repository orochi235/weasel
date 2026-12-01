---
'@weasel-js/geom': patch
---

`bendSegmentSymmetric` answers `false` for a grip naming a segment the set no longer has. It used to throw or bend another subpath's segment, where `bendSegment` answers `false`.

<!-- entry: fix -->
