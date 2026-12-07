---
'@weasel-js/geom': patch
---

`pathFaceArrangement` and the curve booleans count a region covered 32,768 times or more as covered, where its winding used to wrap around.

<!-- entry: fix -->
