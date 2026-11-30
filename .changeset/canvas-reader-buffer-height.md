---
'@weasel-js/core': patch
---

`createCanvasReader` reads the right rows on WebGL when the drawing buffer is shorter than the canvas, as when the canvas is larger than the GPU allows.

<!-- entry: fix -->
