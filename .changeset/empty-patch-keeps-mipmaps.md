---
'@weasel-js/renderer': patch
---

A `writeSubTexture` patch of no texels leaves a mipmapped texture sampling its mipmaps, on WebGL and WebGPU alike.

<!-- entry: fix visual -->
