---
"@weasel-js/renderer": patch
---

WebGL context restoration keeps the last working shader when a replacement registered during the loss fails to compile.

<!-- entry: fix -->
