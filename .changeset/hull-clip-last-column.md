---
'@weasel-js/renderer': patch
---

On a canvas 16384 device pixels wide, batched content under a polygon clip whose edge runs through the last column's pixel centers stays inside the clip, as a stencil-clipped draw does.

<!-- entry: fix visual -->
