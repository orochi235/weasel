---
'@weasel-js/tiles': minor
---

A tile pyramid with `bytesPerTile` picks its level by counting tiles on screen, not listing them. A view that would want millions of tiles no longer lists them all before coarsening. `TileScheme` gains an optional `shownCount(view, level)` for this, which the plane scheme implements; a scheme without it is listed at each level as before.

<!-- entry: fix api -->
