---
'@weasel-js/renderer': patch
---

`GpuDevice.writeTexture` throws a `RangeError` rather than resize a target's color or ids texture, on both backends. Make a target of the new size instead.

<!-- entry: fix behavior -->
