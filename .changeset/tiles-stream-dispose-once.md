---
'@weasel-js/tiles': patch
---

A `TileStream` disposed from its own `onChange`, a load, or a release notifies once, and a second `dispose` does nothing.

<!-- entry: fix -->
