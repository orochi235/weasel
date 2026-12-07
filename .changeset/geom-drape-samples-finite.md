---
'@weasel-js/geom': patch
---

`measureAnchorPath` throws a `RangeError` for a `samples` count that is not a finite number, rather than measuring every curve as length zero.

<!-- entry: fix behavior -->
