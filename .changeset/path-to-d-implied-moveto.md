---
'@weasel-js/geom': patch
---

`pathToD` writes an `M` at the origin of a path whose commands start without one, so its SVG data draws and reads back.

<!-- entry: fix -->
