---
'@weasel-js/kernel3d': patch
---

Resizing a 3D node whose box is off its origin, such as a mesh with its origin at its base, lands its box on the rectangle dragged to rather than displaced from it.

<!-- entry: fix -->
