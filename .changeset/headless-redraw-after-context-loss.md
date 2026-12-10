---
'@weasel-js/headless': patch
---

A Node raster host render whose WebGL2 context is lost while it draws is drawn again on a fresh context, rather than rejecting.

<!-- entry: fix -->
