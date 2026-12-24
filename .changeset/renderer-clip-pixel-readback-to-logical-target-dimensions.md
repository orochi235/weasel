---
'@weasel-js/renderer': patch
---

Reading pixels outside a WebGPU target’s logical bounds returns zeros, including for zero-sized targets.

<!-- entry: fix -->
