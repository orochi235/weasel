---
'@weasel-js/core': patch
---

Picking over a bare adapter with `composePose` and no `getWorldPose` hits a framed child where the canvas draws it. A derived node's dependencies are read there too.

<!-- entry: fix -->
