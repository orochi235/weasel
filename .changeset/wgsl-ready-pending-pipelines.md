---
"@weasel-js/renderer": patch
---

WebGPU program readiness waits for every started pipeline response even after the shader module reports a failure.

<!-- entry: fix -->
