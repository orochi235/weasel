---
'@weasel-js/kernel3d': patch
---

`aimOf3d` and `aimSpace3d` take the viewport's own `up` when no `up` option is given, so a viewport from `viewportOf` outlines and pans on its world's ground.

<!-- entry: fix -->
