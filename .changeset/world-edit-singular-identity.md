---
'@weasel-js/geom': patch
---

Under a singular `transform`, `worldEditToStorage` returns a pose whose `transform` is the identity and whose `rotation` is zero, rather than one missing the `transform` its type declares.

<!-- entry: fix -->
