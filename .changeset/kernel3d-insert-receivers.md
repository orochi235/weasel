---
'@weasel-js/kernel3d': patch
---

`createInsert3dDep` calls `node`, `mint`, and the world's `viewport` as methods of the objects they came on, so one that reads `this` works.

<!-- entry: fix -->
