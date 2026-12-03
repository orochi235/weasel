---
'@weasel-js/quantity': minor
---

`parseUnitExpr` takes an optional unit system, and `resolveUnitExpr` passes its own, so a unit named with a `/` or a digit (`km/h`, `m2`) reads as one unit in an expression, as it does in `resolveUnit`.

<!-- entry: fix -->
