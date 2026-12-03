---
'@weasel-js/core': patch
---

`usePointerStylus` handed a `null` element listens to nothing until it is given one; only an omitted target listens on `window`.

<!-- entry: fix -->
