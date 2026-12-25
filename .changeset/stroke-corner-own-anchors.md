---
'@weasel-js/stroke': patch
---

`cornerOf` reads a polyline without anchor arrays as each point its own anchor, as the stroke edge's segment does, rather than as off every corner.

<!-- entry: fix -->
