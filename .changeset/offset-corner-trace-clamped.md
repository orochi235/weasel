---
'@weasel-js/geom': patch
---

An offset outline keeps a corner whose radius was clamped to fit a short edge as a corner: `offsetCornerTraces` resizes it from the cut it draws, not from its stored radius.

<!-- entry: fix -->
