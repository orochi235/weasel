---
'@weasel-js/renderer': patch
---

A frame that throws under a clip clears its stencil, so a later draw on a shared canvas or tile is not clipped by it.

<!-- entry: fix -->
