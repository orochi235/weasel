---
'@weasel-js/core': patch
---

A tiled layer wrapped in `gateLayer` disappears while `visible()` is false, instead of going on painting the tiles it already held.

<!-- entry: fix visual -->
