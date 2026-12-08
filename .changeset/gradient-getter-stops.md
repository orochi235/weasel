---
'@weasel-js/renderer': patch
---

Gradients whose stops are class instances with `offset` and `color` getters each draw their own colors, rather than sharing the first such gradient's.

<!-- entry: fix visual -->
