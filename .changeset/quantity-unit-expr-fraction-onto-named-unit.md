---
'@weasel-js/quantity': patch
---

`parseUnitExpr` reads a fraction written onto a unit whose name starts with an operator. `1/2/min`, in a system carrying `/min`, is half of one.

<!-- entry: fix -->
