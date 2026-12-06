---
'@weasel-js/svg': patch
---

SVG import drops an `<image>` with a negative width or height, as SVG renders none, rather than drawing it once a transform applies.

<!-- entry: fix -->
