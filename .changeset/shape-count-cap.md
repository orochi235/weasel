---
'@weasel-js/geom': patch
---

`regularPolygonPath` and `starPath` throw a `RangeError` for more than 1,000,000 sides or points, rather than hanging.

<!-- entry: fix behavior -->
