---
"@weasel-js/core": patch
---

A node whose custom `paintBounds` depends on where the view is (it reads `view.x` or `view.y`) is no longer culled after a pan within one zoom level; bounds that read only `view.scale` are still pruned by the render index.

<!-- entry: fix visual -->
