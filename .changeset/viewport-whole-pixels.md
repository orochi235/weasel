---
"@weasel-js/renderer": patch
---

A viewport is applied in whole pixels on WebGPU, truncated toward zero as WebGL truncates it.

On both backends, a draw whose viewport, scissor, and target share no pixel is not issued, does not count as a draw call,
and leaves the target's mipmaps valid.

<!-- entry: fix behavior -->
