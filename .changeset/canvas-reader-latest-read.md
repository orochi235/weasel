---
'@weasel-js/core': patch
---

On WebGPU, a canvas reader answers pixels from the latest region it read, even when an earlier read finishes after it.

<!-- entry: fix -->
