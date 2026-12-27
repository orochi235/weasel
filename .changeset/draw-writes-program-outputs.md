---
"@weasel-js/renderer": patch
---

A WebGL draw keeps the mipmaps of a target attachment its program has no output for, as WebGPU does.

Such a program also draws where WebGL refused it for leaving an attachment without an output.

<!-- entry: fix -->
