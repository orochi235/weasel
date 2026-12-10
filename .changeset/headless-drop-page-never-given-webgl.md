---
'@weasel-js/headless': patch
---

The Node raster host drops a page Chromium never gives WebGL2, so the next render opens a fresh one rather than failing on it too.

<!-- entry: fix -->
