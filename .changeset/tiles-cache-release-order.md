---
'@weasel-js/tiles': patch
---

`TileCache.put` holds and counts the new tile before releasing the one it replaces, so a release that throws or puts again leaves no payload unowned or counted twice.

<!-- entry: fix -->
