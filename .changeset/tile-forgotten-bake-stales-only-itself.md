---
'@weasel-js/tiles': patch
---

A tile pyramid that stopped tracking an old bake no longer marks every later tile stale after an edit. Only a tile whose own forgotten bake was asked before the edit arrives stale.

<!-- entry: fix perf -->
