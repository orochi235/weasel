---
'@weasel-js/renderer': patch
---

`tileGeometry` returns no shapes for a tile size holding no whole pixel, so a negative-size chunks tile scatters nothing.

<!-- entry: fix perf -->
