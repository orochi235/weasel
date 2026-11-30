---
'@weasel-js/core': patch
---

Zoom to fit and the minimap no longer frame copies of what a copying node that consumes its children holds. A boolean result on a hidden layer, say, draws none of its operands, under a copy or not.

<!-- entry: fix -->
