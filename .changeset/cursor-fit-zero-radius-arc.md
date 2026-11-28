---
'@weasel-js/cursor': patch
---

`haloFitsInBox` and `rotationFitsInBox` measure an arc with a zero radius as the straight line it draws, so a glyph using one can be turned when it fits.

<!-- entry: fix -->
