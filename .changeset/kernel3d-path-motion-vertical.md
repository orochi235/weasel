---
'@weasel-js/kernel3d': patch
---

`pathMotion3` with `orient` faces a node along a path that runs along both `up` and the node's own +y, turning its +x onto the path and applying `rotationOffset`, rather than leaving the node's rotation as it was.

<!-- entry: fix -->
