---
'@weasel-js/tiles': patch
---

A tile cache whose `bytesOf` throws for a replacement payload keeps the tile it already held, so the old payload still draws.

<!-- entry: fix -->
