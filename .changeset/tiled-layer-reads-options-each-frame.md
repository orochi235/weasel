---
'@weasel-js/core': patch
---

A tiled layer uses the `maxLevel`, `fadeMs`, `floorTiles`, and `bounds` it passes on each frame, rather than the ones from the frame it was first drawn.

<!-- entry: fix -->
