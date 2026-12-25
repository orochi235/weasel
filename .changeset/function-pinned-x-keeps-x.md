---
"@weasel-js/ui": patch
---

A function layer's `'pinned-x'` endpoint keeps its own x when dragged, moving only in y, so a panned plot or an `xClamp` never moves it past its neighbor.

<!-- entry: fix behavior -->
