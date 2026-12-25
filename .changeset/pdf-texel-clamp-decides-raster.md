---
"@weasel-js/pdf": patch
---

An enlarged image, sprite, or texture fill under a color matrix stays an embedded image in a PDF unless the matrix clamps one of its texels, and only then goes to the `rasterize` hook.

<!-- entry: fix visual -->
