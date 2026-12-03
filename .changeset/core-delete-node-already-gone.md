---
'@weasel-js/core': patch
---

Dragging a node and one that depends on it off the canvas deletes both, and undo brings both back, rather than the batch failing.

<!-- entry: fix -->
