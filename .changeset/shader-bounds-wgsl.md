---
'@weasel-js/renderer': patch
---

Culling and retained layers bound a custom shader by its WGSL as well as its GLSL, so a WGSL vertex stage or a read of the fragment position is no longer clipped on WebGPU, and a WGSL-only program on the kit's vertex stage is bounded by its `bounds`.

<!-- entry: fix visual perf -->
