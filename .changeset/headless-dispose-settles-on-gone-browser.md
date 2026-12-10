---
'@weasel-js/headless': patch
---

The Node raster host's `dispose` settles when its browser has already gone away, rather than rejecting on every call.

<!-- entry: fix -->
