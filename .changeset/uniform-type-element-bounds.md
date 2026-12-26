---
"@weasel-js/renderer": patch
---

`GpuProgram.uniformType` answers `undefined` on WebGL for an element past an array's end, and for an element of a uniform that is no array, as it does on WebGPU.

<!-- entry: fix -->
