---
'@weasel-js/renderer': patch
---

`MeshPatch`'s documentation gives a tensor patch's interior points in the order `evalPatch` reads them

They are net points `(1,1)`, `(2,1)`, `(2,2)`, `(1,2)`, with the first index along `u`.

<!-- entry: fix -->
