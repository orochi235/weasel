---
'@weasel-js/tiles': patch
---

A tile pyramid rebakes a stale tile of the level above or the ring even when its byte bound leaves no room to prefetch, since the rebake replaces a tile it holds.

<!-- entry: fix -->
