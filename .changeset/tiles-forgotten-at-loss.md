---
"@weasel-js/renderer": patch
---

A lost WebGL context or WebGPU device moves `tiles.generation` and zeroes `tiles.count` and `tiles.bytes` at the loss, so a tile holder drops its handles without waiting for a restore WebGPU never sends.

<!-- entry: fix -->
