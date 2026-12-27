---
"@weasel-js/renderer": patch
---

`GpuProgram.uniformType` answers `undefined` on WebGL for an array element the uniform does not have, as on WebGPU.

<!-- entry: fix -->
