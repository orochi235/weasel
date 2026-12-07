---
'@weasel-js/quantity': patch
---

`parseUnitExpr` reads a system's unit named like an exponent as that unit. `1E3` in a system with a unit named `E3` is one `E3`, not 1000.

<!-- entry: fix -->
