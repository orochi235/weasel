---
"@weasel-js/renderer": patch
---

`readPixels` and `readPixelsSync` read the canvas even when the caller has left a framebuffer of its own bound.

<!-- entry: fix -->
