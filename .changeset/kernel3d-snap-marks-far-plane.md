---
'@weasel-js/kernel3d': patch
---

`projectPoint`, and so `projectSnapMarks` and a 3D aim's `project`, answer nothing for a point past the camera's far plane, where the camera draws nothing.

<!-- entry: fix visual -->
