---
'@weasel-js/svg': patch
---

A `<symbol>` that sets its own `fill` or `stroke` keeps it on its children through export and import, rather than taking the paint of the group around its `<use>`.

<!-- entry: fix visual data -->
