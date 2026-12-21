---
'@weasel-js/renderer': patch
---

Disposing a WebGPU renderer unconfigures its canvas context, the caller's own context included.

<!-- entry: fix -->
