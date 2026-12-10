---
'@weasel-js/kernel3d': patch
---

`withAabb` on a rotated pose resizes the local axis that lies along each world axis asked, so a box turned a quarter turn grows the way the target box does rather than along the other axis.

<!-- entry: fix -->
