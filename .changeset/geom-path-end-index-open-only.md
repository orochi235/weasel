---
'@weasel-js/geom': patch
---

`pathEndAnchorIndex` answers -1 for an end on a closed subpath or one of fewer than two anchors, as `pathEndFrame` and `tugPathEnd` reject it, where a stale end resolved to an anchor of a closed subpath.

<!-- entry: fix -->
