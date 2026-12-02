---
'@weasel-js/geom': patch
---

`regularPolygonPath` and `starPath` throw a `RangeError` on a count out of range. `sides` must be a whole number of at least 3 and `points` of at least 2; an infinite count used to hang the page.

<!-- entry: fix behavior -->
