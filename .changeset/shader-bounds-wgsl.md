---
'@weasel-js/renderer': patch
---

Culling and retained layers bound a custom shader by its WGSL as well as its GLSL. A WGSL vertex stage or fragment-position read is no longer clipped on WebGPU, and a WGSL-only program on the kit's vertex stage is bounded by its `bounds`.

<!-- entry: fix visual perf -->
