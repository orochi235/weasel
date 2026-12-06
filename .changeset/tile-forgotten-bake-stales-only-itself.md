---
'@weasel-js/tiles': patch
---

A pyramid that stopped tracking an old bake no longer marks every later tile it bakes stale after an edit: only a tile whose own forgotten bake was asked before the edit arrives stale.

<!-- entry: fix perf -->
