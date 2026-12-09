---
'@weasel-js/kernel3d': patch
---

`createCameraDep` calls `set`, `home`, `limits`, and `origin` as methods of the options object, so one that reads `this` reads the options rather than the dep.

<!-- entry: fix -->
