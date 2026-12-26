---
"@weasel-js/renderer": patch
---

On WebGL, a zero-width or zero-height target's color and ids textures take a whole write at the target's own size, as on WebGPU.

<!-- entry: fix -->
