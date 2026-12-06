---
'@weasel-js/tiles': patch
---

A tile pyramid without `bytesPerTile` stops prefetching on a cold cache once the next tile would pass its byte bound, rather than baking the whole ring.

<!-- entry: fix perf -->
