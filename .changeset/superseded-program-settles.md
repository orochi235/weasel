---
"@weasel-js/renderer": patch
---

`registerProgramAsync` on WebGPU resolves as soon as its replacement is superseded or its renderer disposed, without waiting for the GPU to answer for it.

<!-- entry: fix -->
