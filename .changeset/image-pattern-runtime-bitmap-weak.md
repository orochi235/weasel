---
'@weasel-js/renderer': patch
---

An image pattern of a `bitmapSrc` bitmap holds it only as long as an image node would, so a dropped video frame is freed.

<!-- entry: fix perf -->
