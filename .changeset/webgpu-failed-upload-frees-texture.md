---
'@weasel-js/renderer': patch
---

On WebGPU, creating a texture from an image that cannot be uploaded frees the GPU memory it took at once, rather than leaving it to garbage collection.

<!-- entry: fix -->
