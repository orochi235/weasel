---
"@weasel-js/renderer": patch
---

On WebGPU, `registerProgramAsync` for a replacement shader waits for the GPU's answer on every pipeline the old one draws with, and rejects with `ShaderCompileError` if one is refused.

<!-- entry: fix -->
