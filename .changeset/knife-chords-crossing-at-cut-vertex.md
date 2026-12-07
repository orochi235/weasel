---
'@weasel-js/geom': patch
---

`splitPathByPolyline` cuts two chords of the cut that cross at a bend in one of them as two cuts, so a cross-shaped cut through a square returns four pieces.

<!-- entry: fix -->
