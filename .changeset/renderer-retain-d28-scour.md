---
"@weasel-js/renderer": patch
---

Short shader uniform arrays now zero-fill the remaining slots on WebGL and WebGPU. Supply all slots explicitly if you previously relied on values carried over from another draw.

<!-- entry: fix -->
