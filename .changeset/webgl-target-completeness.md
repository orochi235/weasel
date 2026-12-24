---
'@weasel-js/renderer': patch
---

WebGL render target creation releases its attachments and throws if the framebuffer is incomplete on a live context.

<!-- entry: fix -->
