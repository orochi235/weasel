---
'@weasel-js/renderer': patch
---

A `bitmapSrc` name stops reading as ready once its bitmap is closed, and kept pixels that drew it are drawn again.

<!-- entry: fix -->
