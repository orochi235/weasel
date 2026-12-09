---
'@weasel-js/ui': patch
---

Editing one entry of a sparse array through a property panel leaves the array's other holes empty, rather than filling them with `undefined`.

<!-- entry: fix -->
