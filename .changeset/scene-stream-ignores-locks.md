---
'@weasel-js/core': patch
---

A streamed scene loads and drops cells on a locked layer or under a locked node, instead of throwing from `update` and leaving the cell's nodes in the scene for good.

<!-- entry: fix -->
