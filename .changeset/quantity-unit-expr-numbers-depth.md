---
'@weasel-js/quantity': patch
---

`parseUnitExpr` reads a number as `parseNumber` does, so `5.ft` and `1e3mm` parse, and `resolveUnitExpr` throws its nesting error on a stored expression nested past 1000 levels rather than overflowing the stack.

<!-- entry: rank=-5 fix -->
