---
'@weasel-js/diagram': patch
---

Line jumps a locked connector kept while jumps were turned off, or while they changed, are cleared or recomputed when it is unlocked, even after the editor that turned them off was remounted.

<!-- entry: fix visual -->
