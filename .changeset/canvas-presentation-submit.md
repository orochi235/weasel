---
"@weasel-js/renderer": patch
---

WebGPU presents the canvas at submission, so resizing after a pass split preserves pending offscreen work.

<!-- entry: fix -->
