---
'@weasel-js/tiles': patch
---

Clearing a tile cache or pyramid frees every tile even when a `release` callback throws. Both unpin the floor and rethrow the first error once done.

<!-- entry: fix -->
