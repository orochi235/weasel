---
'@weasel-js/renderer': patch
---

On WebGPU, drawing into or clearing a render target drops the mipmaps of its color and its ids.

They are dropped at the write, so a draw after `generateMipmaps` in the same pass leaves no stale chain behind.

<!-- entry: fix visual -->
