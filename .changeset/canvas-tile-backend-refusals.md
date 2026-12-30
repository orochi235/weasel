---
"@weasel-js/core": patch
---

A refused WebGPU canvas can still paint WebGL tiles, and a failed WebGL tile can still leave the canvas available for whole-surface WebGPU rendering.

<!-- entry: rank=10 fix -->
