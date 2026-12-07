---
'@weasel-js/geom': patch
---

A path whose first subpath opens with no move keeps its corner shapes: the corners on the rest of the path draw, rather than every corner in the path drawing sharp.

<!-- entry: fix -->
