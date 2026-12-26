---
"@weasel-js/renderer": patch
---

A WebGL draw keeps the mipmaps of a target attachment its program has no output for, and draws rather than failing with one enabled, as WebGPU does.

<!-- entry: fix -->
