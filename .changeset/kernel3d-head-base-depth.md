---
'@weasel-js/kernel3d': patch
---

A 3D arrowhead depth-tests each part at the arrow's depth there, so a head whose tip is hidden behind a surface, or lies past the far plane, still shows the part in front.

<!-- entry: fix visual -->
