---
"@weasel-js/ui": patch
---

A function layer whose `xClamp` lies outside the plot's x range adds no anchor for a click or curve press, and a dragged or nudged anchor keeps its x there and moves only in y.

<!-- entry: fix -->
