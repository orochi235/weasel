---
'@weasel-js/renderer': patch
---

On WebGPU, a render target's mipmaps, for its ids as well as its color, are dropped when a clear or a draw writes level 0, including a draw that follows `generateMipmaps` in the same pass, so minified sampling never shows the image from before the write.

<!-- entry: fix visual -->
