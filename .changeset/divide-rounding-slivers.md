---
'@weasel-js/geom': patch
---

`pathDivide`, `pathFacePieces`, and `pathFaceArrangement` give no sliver face between two outlines that only their coordinates' rounding keeps apart.

<!-- entry: fix visual -->
