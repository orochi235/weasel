---
'@weasel-js/headless': patch
---

A Node raster host keeps a page whose script raises an error after calling `serveHeadlessPage`, rather than failing the render.

<!-- entry: fix -->
