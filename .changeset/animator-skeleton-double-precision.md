---
'@weasel-js/animator': patch
---

`resolveSkeleton` and `toMat3` now build double-precision matrices, so a joint far from the origin keeps a small move instead of snapping to the float32 grid.

<!-- entry: fix -->
