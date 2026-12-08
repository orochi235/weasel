---
'@weasel-js/renderer': patch
---

A frame that throws under a clip clears the stencil of the rect it drew in, so a co-tenant drawing after it on a shared canvas, or a later draw into the same baked tile, is no longer clipped by it.

<!-- entry: fix -->
