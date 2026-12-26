---
"@weasel-js/renderer": major
---

On WebGPU, `registerProgramAsync` for a replacement program resolves only once the GPU accepts its pipelines, and rejects if it refuses them.

<!-- entry: fix -->
