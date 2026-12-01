---
'@weasel-js/geom': patch
---

`restoreCorners` keeps a corner spec stored on a closed contour's closing anchor. That is where the corner at the contour's start is read from when the path closes with a line.

<!-- entry: fix -->
