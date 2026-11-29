---
'@weasel-js/core': patch
---

Zoom to fit and the minimap no longer frame copies of the operands of a copying node that consumes its children, such as a boolean result on a hidden layer: nothing under it is drawn.

<!-- entry: fix -->
