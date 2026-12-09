---
'@weasel-js/geom': patch
---

`snipPathAt` keeps the subpaths it does not touch at the coordinates the path stored them at, so a compound path spanning a wide range no longer has its other lines rounded together.

<!-- entry: fix -->
