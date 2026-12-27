---
'@weasel-js/tiles': patch
---

`TileCache.put` releases a payload that `bytesOf` throws for.

The cache owns every payload it is given, so a caller that released one itself after the throw should stop.

<!-- entry: fix -->
