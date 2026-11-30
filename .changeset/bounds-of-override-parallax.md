---
'@weasel-js/core': patch
---

Selection chrome on a parallax-layer node lands where the node is drawn when the canvas passes `geometry.boundsOf`.

`geometry.boundsOf` answers the box in the node's own layer's world, as its pose is stored; the canvas maps it through the layer's plane.

<!-- entry: fix -->
