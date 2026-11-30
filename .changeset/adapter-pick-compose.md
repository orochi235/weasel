---
'@weasel-js/core': patch
---

Picking over a bare adapter with `composePose` and no `getWorldPose` hits a framed child, and reads a derived node's dependencies, where the canvas draws them.

<!-- entry: fix -->
