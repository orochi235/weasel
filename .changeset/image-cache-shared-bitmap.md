---
'@weasel-js/renderer': patch
---

An image loader that answers two `src`s with the same `ImageBitmap` keeps it drawing under the other `src` when one is released or dropped from the cache, closing it only once neither holds it.

<!-- entry: fix -->
