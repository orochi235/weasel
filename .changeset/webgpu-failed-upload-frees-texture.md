---
'@weasel-js/renderer': patch
---

On WebGPU, creating a texture from an image that cannot be uploaded frees its GPU memory at once.

<!-- entry: fix -->
