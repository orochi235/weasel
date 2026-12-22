---
'@weasel-js/renderer': patch
---

On WebGPU, a shader whose pipeline the GPU refuses for one vertex layout or draw state keeps drawing with the layouts and states it accepts.

<!-- entry: fix -->
