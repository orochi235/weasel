---
'@weasel-js/renderer': patch
---

On WebGPU, an upload, mipmap build, or resolve that throws mid-pass no longer makes the frame end that render pass twice.

<!-- entry: fix -->
