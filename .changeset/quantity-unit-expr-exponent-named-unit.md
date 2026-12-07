---
'@weasel-js/quantity': patch
---

`parseUnitExpr` reads a unit the system names written straight onto a number, such as `1E3` in a unit named `E3`, as that unit rather than as an exponent.

<!-- entry: fix -->
