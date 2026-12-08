---
'@weasel-js/renderer': patch
---

`GpuDevice.writeTexture` throws a `RangeError` for a write that would resize a target's color or ids texture, on WebGL and WebGPU alike; make a target of the new size instead.

<!-- entry: fix behavior -->
