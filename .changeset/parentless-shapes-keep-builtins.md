---
'@weasel-js/core': patch
---

Replacing a built-in painter in a registry made with `createNodeShapes({ parent: null })` changes that registry alone, and other canvases keep the built-in

A parentless registry's painters also count in `scopedShapeClaims` now, as any scene registry's do.

<!-- entry: fix -->
