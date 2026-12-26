---
"@weasel-js/renderer": patch
---

`WeaselRenderer.programsReady()` stays false on WebGPU until the GPU has answered for every pipeline started, not only for the shader modules.

<!-- entry: fix -->
