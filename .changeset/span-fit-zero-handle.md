---
'@weasel-js/geom': patch
---

Deleting an anchor that split a cubic restores a handle that sat on its anchor.

The original cubic comes back, rather than one with a short handle there.

<!-- entry: fix -->
