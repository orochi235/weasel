---
'@weasel-js/loupe': patch
---

A `canvasPixelSource` whose box has no width or height reads no color, so the layer below it is sampled instead.

<!-- entry: fix -->
