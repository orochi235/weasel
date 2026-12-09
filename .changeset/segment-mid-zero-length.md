---
'@weasel-js/geom': patch
---

The midpoint snap of a curved segment of zero length sits at its parameter's middle, as a zero-length line's does, rather than at its start.

<!-- entry: fix -->
