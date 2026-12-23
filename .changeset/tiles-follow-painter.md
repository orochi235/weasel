---
'@weasel-js/core': patch
---

A tiled scene layer is baked again when its `drawOne` changes, and after any edit when a custom `drawOne` gives no `paintBounds`.

Keep `drawOne` stable across renders, since an inline one now bakes every tile on each render, and give a custom one its `paintBounds` so that an edit bakes only the tiles it reaches.

<!-- entry: fix visual -->
