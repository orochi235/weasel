---
'@weasel-js/tiles': patch
---

A `TilePyramid` whose byte bound is full of tiles left behind by a pan evicts them to prefetch the new view's ring and the level above, rather than prefetching nothing.

<!-- entry: fix perf -->
