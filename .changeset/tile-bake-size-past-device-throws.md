---
'@weasel-js/renderer': patch
---

`tiles.bake` and `tiles.begin` throw a `RangeError` for a tile side past the device's largest texture, rather than returning a tile that holds no image.

<!-- entry: fix -->
