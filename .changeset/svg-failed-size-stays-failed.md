---
'@weasel-js/renderer': patch
---

An SVG size that failed to rasterize is not tried again until a new raster takes the old one's place, or `retryImage`.

<!-- entry: fix -->
