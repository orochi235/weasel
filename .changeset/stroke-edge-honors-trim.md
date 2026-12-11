---
'@weasel-js/stroke': patch
---

`nearestStrokeEdge` follows the stroke's `trim`: it finds edges only along the stretch drawn, caps each end the trim cuts, and answers `null` when the trim draws nothing.

<!-- entry: fix -->
