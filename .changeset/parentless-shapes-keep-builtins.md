---
'@weasel-js/core': patch
---

Replacing a built-in painter in a `createNodeShapes({ parent: null })` registry no longer changes other canvases

A parentless registry's painters also count in `scopedShapeClaims` now, as any scene registry's do.

<!-- entry: fix -->
