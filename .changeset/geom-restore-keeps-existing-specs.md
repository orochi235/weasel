---
'@weasel-js/geom': patch
---

Restoring corners never folds away an anchor that already holds a corner shape, so the result keeps the corners it had.

<!-- entry: fix -->
