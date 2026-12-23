---
"@weasel-js/kernel3d": patch
---

`aimOf3d` and `aimSpace3d` meet the ground for an `up` of zero length or with no finite direction, reading it as +y as the camera does.

<!-- entry: fix -->
