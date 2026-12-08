---
'@weasel-js/renderer': patch
---

A renderer frees the temporary meshes a frame that threw had uploaded as its next frame starts, so retrying a failing scene no longer piles up GPU buffers.

<!-- entry: fix -->
