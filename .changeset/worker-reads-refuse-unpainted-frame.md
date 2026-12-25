---
'@weasel-js/core': patch
---

A worker canvas's `colorAt` and tiled id reads answer `null` after a frame that took a change and failed to paint, instead of showing what was never drawn

<!-- entry: fix -->
