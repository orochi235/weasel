---
'@weasel-js/quantity': patch
---

`resolveUnitExpr` throws on a stored expression that contains itself through a left operand, rather than growing until memory runs out.

<!-- entry: fix -->
