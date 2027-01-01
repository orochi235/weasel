---
"@weasel-js/renderer": minor
"@weasel-js/core": minor
---

A canvas too large for the GPU draws its whole scene at a lower resolution. `WeaselRenderer.dpr` is the density it draws at, which is the `dpr` it was given wherever that fits. Code that sizes work in device pixels from its own `dpr` should read the renderer's. A shared canvas its host sized too large throws a `RangeError` when a tile paints, since its tiles would land in the wrong places.

<!-- entry: fix api visual -->
