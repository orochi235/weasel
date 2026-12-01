---
'@weasel-js/geom': patch
---

`regularPolygonPath` throws a `RangeError` unless `sides` is a whole number of at least 3, and `starPath` unless `points` is a whole number of at least 2. An infinite count used to hang the page.

<!-- entry: fix behavior -->
