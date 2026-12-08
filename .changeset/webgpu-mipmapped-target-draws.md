---
'@weasel-js/renderer': patch
---

On WebGPU, a target whose color or ids texture has had mipmaps generated still draws, into level 0, rather than failing its next pass.

<!-- entry: fix -->
