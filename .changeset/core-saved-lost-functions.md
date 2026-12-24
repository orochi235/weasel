---
'@weasel-js/core': patch
---

Undo and redo read back from a saved history now warn in the `scene` debug namespace when they restore a node without a function or layout its scene's registry did not hold, instead of treating it as one the node never had.

<!-- entry: fix data -->
