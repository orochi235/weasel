---
'@weasel-js/kernel3d': patch
---

`orbitBy` holds only the pitch inside its limits and `dollyBy` only the distance, so an orbit no longer jumps a far camera's distance and a dolly no longer tilts it.

<!-- entry: fix -->
