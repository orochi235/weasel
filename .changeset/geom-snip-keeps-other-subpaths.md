---
'@weasel-js/geom': patch
---

`snipPathAt` leaves every subpath but the snipped one as the path held it, where it rebuilt them from their stroke and dropped those that stroke nothing, such as a lone `M`.

<!-- entry: fix -->
