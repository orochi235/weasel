---
"@weasel-js/ui": patch
---

An anchor of a `FunctionLayer` with `domain: '1d'` or `constrain: 'function'` no longer passes its neighbor when dragged at the plot's edge with that neighbor just outside the plot; it keeps its x there and moves only in y.

<!-- entry: fix -->
