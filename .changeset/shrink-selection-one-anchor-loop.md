---
'@weasel-js/geom': patch
---

`shrinkAnchorSelection` keeps the anchor of a selected one-anchor closed loop, which has no edge to erode, rather than clearing it.

<!-- entry: fix -->
