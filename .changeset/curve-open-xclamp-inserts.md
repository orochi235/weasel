---
"@weasel-js/ui": patch
---

A `FunctionLayer` with `constrain: 'function'` and an `xClamp` open at one end, as `[0, Infinity]`, adds points between its anchors and moves an anchor in y on a vertical arrow key; an open end now takes the plot's bound for the anchors' spacing and the arrow step.

<!-- entry: fix -->
