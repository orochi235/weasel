---
'@weasel-js/renderer': patch
---

On WebGPU, a texture write that throws, such as one from a cross-origin image without CORS, leaves the texture holding its previous image, as on WebGL.

<!-- entry: fix -->
