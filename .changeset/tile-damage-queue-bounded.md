---
'@weasel-js/core': patch
---

A tiled scene layer that stops reading its damage holds a bounded queue, and redraws in full when it reads again.

<!-- entry: fix perf -->
