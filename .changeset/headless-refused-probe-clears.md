---
'@weasel-js/headless': patch
---

The Node raster host keeps a page whose WebGL2 came back after a lost context, rather than relaunching the browser on its next failed render.

<!-- entry: fix -->
