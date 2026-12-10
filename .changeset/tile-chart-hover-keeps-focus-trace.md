---
'@weasel-js/ui': patch
---

In `TileStacks` and `TileShelf`, moving the pointer off a tile while another tile has keyboard focus traces the focused tile's key again, rather than clearing the trace.

<!-- entry: fix -->
