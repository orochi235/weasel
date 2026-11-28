---
'@weasel-js/headless': patch
---

Calling the Node raster host's `dispose` again while it is still closing settles only once the page and browser are closed.

<!-- entry: fix -->
