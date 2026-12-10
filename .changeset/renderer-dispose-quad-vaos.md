---
'@weasel-js/renderer': patch
---

Disposing a renderer frees the vertex arrays its custom shader commands and effect passes drew the shared quad with, so a WebGL context that outlives the renderer no longer holds them.

<!-- entry: fix -->
