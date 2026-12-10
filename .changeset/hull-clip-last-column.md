---
'@weasel-js/renderer': patch
---

Batched content under a polygon clip no longer paints the last column of a 16384-pixel-wide canvas the clip excludes. It matches a stencil-clipped draw there.

<!-- entry: fix visual -->
