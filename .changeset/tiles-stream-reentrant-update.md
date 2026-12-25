---
'@weasel-js/tiles': patch
---

A `TileStream` updated from its own `load` abort listener, `onError` or `release` keeps the newer view, retries a failed tile, and releases each payload once.

<!-- entry: fix -->
