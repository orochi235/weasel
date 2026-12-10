---
'@weasel-js/tiles': patch
---

`TilePyramid` finds finer stand-ins for a missing tile by following the tiles it holds, so a sparse deep tile under a large `finerLevels` no longer stalls a frame.

<!-- entry: fix perf -->
