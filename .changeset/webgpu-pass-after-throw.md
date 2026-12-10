---
'@weasel-js/renderer': patch
---

On WebGPU, a texture upload, mipmap build, or resolve that throws mid-pass no longer leaves the renderer ending the same render pass twice when the frame closes.

<!-- entry: fix -->
