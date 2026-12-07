---
'@weasel-js/kernel3d': patch
---

Log depth keeps surfaces a few centimeters apart near the eye at distinct depths under a large knee, and `logDepthAt` stays finite for a knee far past the far plane.

`logDepthUniform`'s three numbers changed meaning; pass them to `weaselLogDepth` from the same release, as before.

<!-- entry: fix visual -->
