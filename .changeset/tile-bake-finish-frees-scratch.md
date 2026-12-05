---
'@weasel-js/renderer': patch
---

A tile baked over several calls frees its own scratch buffer when `finish` throws keeping the tile, rather than holding it until the renderer is torn down.

<!-- entry: fix -->
