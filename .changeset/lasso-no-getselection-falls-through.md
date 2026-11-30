---
'@weasel-js/editing': patch
---

`selectFromLasso` on an adapter with no `getSelection` leaves the lasso to the next behavior and the default selection instead of canceling it.

<!-- entry: fix -->
