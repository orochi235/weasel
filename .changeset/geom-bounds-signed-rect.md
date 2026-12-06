---
'@weasel-js/geom': patch
---

`boundsOfPath` and `boundsOfPaths` measure a rect with a negative width or height by the area it draws, with nonnegative extents.

<!-- entry: fix -->
