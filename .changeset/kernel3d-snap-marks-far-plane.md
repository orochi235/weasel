---
'@weasel-js/kernel3d': patch
---

`projectSnapMarks` leaves out a snap mark past the camera's far plane, where the camera draws nothing.

<!-- entry: fix visual -->
