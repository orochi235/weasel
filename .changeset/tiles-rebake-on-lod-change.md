---
'@weasel-js/core': major
---

Tiled scene layers bake again when the scene slot's `lod.collapseBelowPx` changes, on a page canvas and in a render worker, where tiles kept showing the old collapse size.

A tiled layer with a `damage` that is drawn live, with no tiles to keep it, is now drawn afresh each frame instead of cached by its `deps`, which only say when every tile stales.

<!-- entry: fix visual -->
