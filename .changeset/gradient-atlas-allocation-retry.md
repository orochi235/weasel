---
'@weasel-js/renderer': patch
---

A gradient atlas whose texture fails to allocate tries again on the next gradient, rather than drawing every later gradient into no texture.

<!-- entry: fix -->
