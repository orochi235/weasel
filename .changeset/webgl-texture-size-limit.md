---
"@weasel-js/renderer": patch
---

An image wider or taller than the WebGL context's `MAX_TEXTURE_SIZE` throws a `RangeError` naming both sizes when it is uploaded, as it does on WebGPU.

<!-- entry: fix behavior -->
