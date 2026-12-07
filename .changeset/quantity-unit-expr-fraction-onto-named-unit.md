---
'@weasel-js/quantity': patch
---

`parseUnitExpr` reads a fraction written onto a unit the system names whose name starts with an operator, `1/2/min` in a system carrying `/min`, as half of that unit.

<!-- entry: fix -->
