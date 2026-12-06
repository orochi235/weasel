---
'@weasel-js/core': patch
---

A tiled layer's tile whose part-baked bake was dropped, because the view moved off it, bakes once when the view returns after an edit, rather than twice.

<!-- entry: fix perf -->
