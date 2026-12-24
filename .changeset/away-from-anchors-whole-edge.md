---
'@weasel-js/geom': patch
---

`pathAwayFromAnchors` leaves out an edge a rounded corner's cut takes whole, so dragging an anchor next to that corner no longer snaps to an edge that is not drawn.

<!-- entry: fix -->
