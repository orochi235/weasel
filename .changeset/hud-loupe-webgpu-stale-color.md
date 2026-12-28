---
"@weasel-js/hud": patch
---

On WebGPU a loupe reports `null` rather than an old color while the pixel under its aim is being read back, and after a read that failed.

<!-- entry: fix -->
