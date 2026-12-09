---
'@weasel-js/geom': patch
---

`tessellate` resolves outlines that cross a hair from one edge's end, rather than missing the crossing and falling back to the stencil or a wrong fill.

<!-- entry: fix visual -->
