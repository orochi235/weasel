---
'@weasel-js/core': minor
---

Editing a stroke sized in screen pixels on a tiled scene layer no longer leaves its old ink in neighboring tiles baked far zoomed out. `TileDamage` takes an optional `reachPx(box)`, how many screen pixels paint reaches past a box it reported, and the tile host grows each box by that much at each tile's level.

<!-- entry: fix api -->
