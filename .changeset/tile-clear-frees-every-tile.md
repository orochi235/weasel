---
'@weasel-js/tiles': patch
---

`TileCache.clear` and `TilePyramid.clear` free every tile and unpin the floor even when a `release` callback throws, rethrowing the first error once they are done.

<!-- entry: fix -->
