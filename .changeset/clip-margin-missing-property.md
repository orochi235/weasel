---
'@weasel-js/labkit': patch
---

A tiled surface keeps painting in a browser without `overflow-clip-margin`, such as Safari, when a tile sits under `overflow: clip` or paint containment.

<!-- entry: fix -->
