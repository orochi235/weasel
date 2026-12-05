---
'@weasel-js/geom': patch
---

`tugPathEnd` drops the end anchor's dangling handle when it continues the end with a straight piece, so the extension runs straight along the tangent where that handle bent it.

<!-- entry: fix -->
