---
'@weasel-js/renderer': patch
---

On WebGPU, a custom shader's own uniform named `u_targetHeight` keeps the value its command supplies instead of being replaced with the framebuffer height on every draw.

<!-- entry: fix -->
