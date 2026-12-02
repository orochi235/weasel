---
'@weasel-js/core': patch
---

An SVG or `bitmapSrc` image in a worker render loads from the next page when the page it would have asked has closed, instead of staying pending.

<!-- entry: fix -->
