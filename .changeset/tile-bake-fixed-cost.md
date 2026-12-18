---
'@weasel-js/core': patch
---

A tiled layer on a slow GPU or a software rasterizer finishes baking in a few frames, where a draw with a high fixed cost used to have each tile cut into as many as 256 parts, baked one a frame.

<!-- entry: perf -->
