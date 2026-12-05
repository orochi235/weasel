---
'@weasel-js/geom': patch
---

`zigzagPath` and `roughenPath` space the points they add to a curved segment evenly along its length, as documented, where they stepped its parameter evenly and bunched the points where the curve runs slow.

<!-- entry: fix -->
