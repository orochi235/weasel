---
'@weasel-js/renderer': patch
---

On WebGPU, `readPixels` on a canvas resized since its last frame returns transparent pixels, as WebGL does.

<!-- entry: fix -->
