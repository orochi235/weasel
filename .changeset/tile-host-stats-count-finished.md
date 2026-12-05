---
'@weasel-js/core': patch
'@weasel-js/tiles': patch
---

`TileHostStats.baked` counts tiles finished, a tile baked in parts once in the frame it is whole, where it counted every bake asked for; `bakeMs` times the bakes alone, not the pyramid's planning around them; and `bytes` is read after a frame that finished no tile frees the scratch buffer, so it no longer reports that buffer once it is gone. `TileFrame.baked` is documented as the bakes asked for.

<!-- entry: fix -->
