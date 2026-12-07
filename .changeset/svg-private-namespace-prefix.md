---
'@weasel-js/svg': patch
---

An imported SVG reads weasel's private elements, such as a conic gradient, under whatever prefix binds their namespace, not only `wzl`.

<!-- entry: fix -->
