---
"@weasel-js/renderer": patch
---

On WebGL, a draw or resolve that writes no pixel keeps a target's generated mipmaps, as on WebGPU.

<!-- entry: fix visual -->
