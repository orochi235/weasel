---
"@weasel-js/guides": minor
---

A highlighted grid cell shows only where its own grid does: inside its region's outline, and not under a region painting over it.

`GridCell` carries what it is cut to, in world units: `outline`, its region's, and `holes`, the outlines of the regions over part of it. `pointToGridCell` and `useGridCellHover` fill both in, and `createCellHighlightLayer` clips to them. A `getCell` of your own that leaves them out draws the whole box.

<!-- entry: fix api visual -->
