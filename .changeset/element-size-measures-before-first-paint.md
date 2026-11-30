---
'@weasel-js/routing': patch
---

`useElementSize` measures a newly mounted element before the browser paints it, so a canvas sized from it never draws a frame at 0 × 0.

<!-- entry: fix -->
