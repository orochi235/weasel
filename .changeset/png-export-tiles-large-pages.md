---
"@weasel-js/export": patch
---

A PNG export larger than the GPU's drawing buffer is drawn in tiles instead of rejecting.

`exportRegionPng` and the `png` format draw an image past the buffer the WebGL2 context gives (8192 pixels wide on
many GPUs) in tiles as large as that buffer, all from the one captured plan, and stitch them into one image. An
image the buffer holds is still drawn in one render.

<!-- entry: rank=5 fix -->
