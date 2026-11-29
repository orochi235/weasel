---
'@weasel-js/renderer': patch
'@weasel-js/paint': patch
---

A tile pattern's `size` is held to 2048 pixels, in `createTilePattern` and the built-in pattern specs alike. A pattern asked for at 100000 pixels draws and exports a 2048-pixel tile instead of allocating a canvas that size and hanging the tab.

<!-- entry: fix -->
