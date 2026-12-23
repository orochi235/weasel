---
'@weasel-js/kernel3d': patch
---

A 3D camera drag works with a `camera3d` dep whose `get` returns a fresh copy, and `createCameraDep` with a viewport that does.

<!-- entry: fix rank=-5 -->
