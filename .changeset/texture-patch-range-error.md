---
'@weasel-js/renderer': patch
---

`GpuDevice.writeSubTexture` throws a `RangeError` on both backends for a patch past the texture or short of bytes.

<!-- entry: fix -->
