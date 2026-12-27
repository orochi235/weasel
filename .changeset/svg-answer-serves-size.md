---
'@weasel-js/renderer': patch
---

An SVG whose loader answers a size too small keeps the sharper raster it has, and one answered at any size that covers it uses the smallest.

<!-- entry: fix visual -->
