---
'@weasel-js/geom': patch
---

`pathDivide` and `pathFaceArrangement` give no sliver face between outlines that only their coordinates' rounding keeps apart.

`pathFacePieces` likewise.

<!-- entry: fix visual -->
