---
'@weasel-js/tiles': patch
---

A `TileStream` over `maxHeld`, or a `TilePyramid` over its byte bound, now reaches the finest coarser level that fits even when a view straddles a tile edge shared by many levels.

<!-- entry: fix -->
