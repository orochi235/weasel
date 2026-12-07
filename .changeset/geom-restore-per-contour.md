---
'@weasel-js/geom': patch
---

Restoring corners judges a corner on each contour it folds on, so one that folds wrongly on one contour stays expanded there even where the same corner folds cleanly on another.

<!-- entry: fix -->
