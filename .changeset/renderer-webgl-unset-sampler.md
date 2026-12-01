---
'@weasel-js/renderer': patch
---

On WebGL, a shader's sampler that nothing set samples transparent black, as on WebGPU, not whatever another draw left on unit 0.

<!-- entry: fix visual -->
