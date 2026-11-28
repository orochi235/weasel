---
'@weasel-js/headless': patch
---

The Node raster host drops a page Chromium refuses WebGL after a lost context, so the next render opens a fresh one.

<!-- entry: fix -->
