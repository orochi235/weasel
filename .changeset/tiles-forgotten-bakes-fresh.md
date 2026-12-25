---
'@weasel-js/tiles': patch
---

A `TilePyramid` no longer rebakes fresh tiles, or a restarted one, as stale after many bakes were left unfinished and the content was edited.

The pyramid keeps a record of each bake it stops polling until that tile is asked for again or `restartBake` is called for it, so a baker that cancels a bake should call `restartBake`.

<!-- entry: fix perf -->
