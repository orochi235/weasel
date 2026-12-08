---
'@weasel-js/renderer': patch
---

A `WeaselRenderer` whose construction fails on a GPU allocation deletes the programs, buffers, and textures it had already made, so a context or device that outlives it keeps none of them.

<!-- entry: fix -->
