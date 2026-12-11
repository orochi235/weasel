---
'@weasel-js/core': patch
---

`cornerResizeHandles` gives each call its own anchor objects, so editing one no longer changes where every later resize anchors.

<!-- entry: fix -->
