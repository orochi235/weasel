---
'@weasel-js/headless': patch
---

When Chromium refuses a page WebGL after its context is lost, the Node raster host opens a fresh page for the next render instead of failing one more render on the old one.

<!-- entry: fix -->
