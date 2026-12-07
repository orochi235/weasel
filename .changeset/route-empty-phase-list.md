---
'@weasel-js/routing': patch
---

`routesForSpec` writes a binding with an empty `phase` list as `[*:*]`, a route `parseRoute` reads back.

<!-- entry: fix -->
