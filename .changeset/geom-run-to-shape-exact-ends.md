---
"@weasel-js/geom": patch
---

`TrackRun.toShape` returns the run's supplied end fractions and the shape's own pen-lift fractions exactly, so a slice through it never takes in a sliver of the stroke across a lift.

<!-- entry: fix -->
