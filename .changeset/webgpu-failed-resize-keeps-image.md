---
'@weasel-js/renderer': patch
---

On WebGPU, a texture write that throws, as a cross-origin image without CORS does, leaves the texture's previous image.

<!-- entry: fix -->
