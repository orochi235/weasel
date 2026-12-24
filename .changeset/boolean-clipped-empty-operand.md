---
"@weasel-js/core": patch
---

A group inside a boolean group whose clip shows none of its children counts as an empty operand: intersecting with it gives an empty shape, and as the backmost operand of a subtraction it leaves nothing.

<!-- entry: fix visual -->
