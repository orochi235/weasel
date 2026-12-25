---
'@weasel-js/labkit': patch
---

A canvas layer's repaint clears its whole backing store, so no old color stays in the last row or column at a fractional pixel density.

<!-- entry: fix visual -->
