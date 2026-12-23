---
'@weasel-js/geom': patch
---

`pathFromD` ends the path at a character SVG cannot read after a closepath, rather than drawing the contours that follow it.

<!-- entry: fix -->
