---
'@weasel-js/renderer': patch
---

On WebGPU, `readPixels` after the canvas is resized and before the next frame returns transparent pixels, as WebGL does, instead of the previous frame's image.

<!-- entry: fix -->
