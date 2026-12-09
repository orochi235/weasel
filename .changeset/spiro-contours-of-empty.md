---
'@weasel-js/geom': patch
---

`spiroContoursOf` reads an empty spiro path back as no contours, as `spiroToPath([])` wrote it, rather than null.

<!-- entry: fix -->
