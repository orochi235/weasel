---
'@weasel-js/core': patch
---

A canvas's tiled layers keep within the frame's bake budget together. Once it is spent, later layers draw from the tiles they hold.

<!-- entry: fix perf -->
