---
'@weasel-js/tiles': patch
---

A `TilePyramid` frame's `stale` list leaves out a stale tile that took no share of the picture, such as a fade's destination at its start.

<!-- entry: fix -->
