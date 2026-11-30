---
'@weasel-js/core': patch
---

Zoom to fit and the minimap no longer frame copies of a copying group's own paint. Only its children are drawn in each copy; a symmetry group's background box is drawn once.

<!-- entry: fix -->
