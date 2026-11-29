---
'@weasel-js/core': patch
---

Zoom to fit and the minimap frame only the children a copying group draws in each copy, not copies of the group's own paint (a symmetry group's background box, say), which is drawn once.

<!-- entry: fix -->
