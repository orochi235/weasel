---
'@weasel-js/renderer': patch
---

On WebGPU, re-registering a shader with WGSL that fails to compile keeps the previous shader drawing.

A replacement that compiles takes over from the first frame after the GPU accepts it.

<!-- entry: fix -->
