---
'@weasel-js/renderer': patch
---

On WebGL, a custom shader's uniform takes a typed array of any number class: a `Uint32Array` for a `float[2]` uniform, for one, is written as floats, as WebGPU already did.

<!-- entry: fix -->
