---
'@weasel-js/cursor': patch
---

`haloFitsInBox` and `rotationFitsInBox` add nothing for an arc that ends where it starts, which SVG leaves undrawn.

<!-- entry: fix -->
