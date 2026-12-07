---
'@weasel-js/geom': patch
---

`trianglesToPath` no longer joins float32 triangles across a narrow gap far from the origin, or across any gap when the vertex list holds a far-off vertex no triangle uses.

<!-- entry: fix -->
