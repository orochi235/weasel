---
'@weasel-js/tiles': patch
---

A `TileStream` whose release throws still releases down to its bound and calls `onChange`, then rethrows the first error.

<!-- entry: fix -->
