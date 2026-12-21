---
'@weasel-js/renderer': patch
---

On WebGPU, re-registering a custom shader with WGSL that fails to compile keeps the previous shader drawing, as WebGL does; a replacement that compiles takes over from the next frame after the GPU accepts it.

<!-- entry: fix -->
