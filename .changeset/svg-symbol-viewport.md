---
'@weasel-js/svg': patch
---

An imported `<symbol>` is placed at its own `x` and `y`, reads gradient percentages of the size its `<use>` gives it, and draws nothing at a zero size.

A nested `<svg>` of zero size draws nothing either.

<!-- entry: fix visual -->
