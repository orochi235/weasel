---
'@weasel-js/geom': patch
---

A `PathBuilder` path whose first command is not a move keeps its start at the path's own (0, 0) when `setOrigin` or `autoOrigin` measures it from an origin.

<!-- entry: fix -->
