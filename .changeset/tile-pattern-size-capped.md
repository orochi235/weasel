---
'@weasel-js/renderer': patch
'@weasel-js/paint': patch
---

A tile pattern larger than 2048 pixels draws and exports at 2048, rather than allocating a canvas its full size.

<!-- entry: fix visual -->
