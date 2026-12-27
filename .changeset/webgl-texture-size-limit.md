---
"@weasel-js/renderer": patch
---

Uploading an image past the WebGL context's `MAX_TEXTURE_SIZE` throws a `RangeError`, as it does on WebGPU.

<!-- entry: fix behavior -->
