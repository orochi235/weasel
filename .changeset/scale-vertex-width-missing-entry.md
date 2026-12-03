---
'@weasel-js/paint': patch
'@weasel-js/stroke': patch
---

A `null` entry in `vertexWidths` reads as the stroke's width in an inner or outer stroke's outline and bounds, as the canvas draws it, rather than throwing.

<!-- entry: fix -->
