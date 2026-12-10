---
'@weasel-js/labkit': patch
---

A tiled surface keeps hearing an element resize while it is still registered under another id, such as an element that is both the container and a tile, after one of them is released.

<!-- entry: fix -->
