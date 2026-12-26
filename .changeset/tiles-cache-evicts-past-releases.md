---
'@weasel-js/tiles': major
---

`TileCache.trim` and `clear` finish their work when a release throws, pins or unpins a floor tile, or puts a tile.

`trim` keeps evicting under the live bound and rethrows the first error at the end, keeps a tile a release pins, and
can evict one a release unpins. `clear` repeats until nothing is held, so a tile a release puts meanwhile is freed too.

<!-- entry: fix -->
