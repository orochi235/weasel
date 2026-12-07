---
'@weasel-js/core': patch
---

`centersBetween` leaves out a node its ancestors' clips hide entirely, which no click could select.

<!-- entry: fix -->
