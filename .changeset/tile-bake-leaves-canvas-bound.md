---
"@weasel-js/renderer": patch
---

Baking a tile leaves the canvas bound, so a host sharing the WebGL context can clear or draw between frames.

<!-- entry: fix -->
