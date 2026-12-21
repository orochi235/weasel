---
'@weasel-js/renderer': patch
---

Disposing a WebGPU renderer unconfigures the canvas context it configured, the caller's own context included, releasing its presentation textures on the shared device.

<!-- entry: fix -->
