---
'@weasel-js/core': patch
---

A `delete` op whose node is already gone, as when an earlier delete in the same batch took it as a dependent, removes nothing and undoes to nothing instead of throwing.

<!-- entry: fix -->
