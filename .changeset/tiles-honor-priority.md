---
'@weasel-js/tiles': patch
---

`TilePyramid` and `TileStream` take tiles by `WantedTile.priority`, on screen first and then the ring, in whatever order they are listed.

<!-- entry: fix -->
