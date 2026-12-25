---
"@weasel-js/core": patch
---

A tiled scene layer keeps redrawing a node whose vertex colors are a function of time, as `cycleVertexColors` sets, rather than leaving its tiles at the first frame's colors.

<!-- entry: fix visual -->
