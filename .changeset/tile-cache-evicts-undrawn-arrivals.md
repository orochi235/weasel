---
'@weasel-js/tiles': patch
---

A tile cache can evict a tile that arrived this frame but was not drawn, such as a prefetched tile, so a prefetch no longer holds the cache over its byte bound or pushes out a tile drawn on screen.

<!-- entry: fix -->
