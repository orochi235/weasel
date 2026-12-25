---
'@weasel-js/geom': patch
'@weasel-js/path-tools': patch
---

Dragging an anchor no longer snaps to an edge beside a rounded corner that the drag itself reshapes

`pathAwayFromAnchors` drops every segment ending at a corner whose cut the moving anchors can change: a corner beside a moving anchor, and each corner joined to one through a shared edge. The unmoved anchors are still offered as targets.

<!-- entry: fix -->
