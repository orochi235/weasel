---
'@weasel-js/core': patch
---

A tiled layer whose `damage` source is another object than the last frame's, as when a canvas switches to another scene with the same layers, stales every tile it holds, so the previous scene's pixels no longer stay on screen.

<!-- entry: fix -->
