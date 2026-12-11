---
'@weasel-js/guides': patch
---

`cellOf` and `pointToGridCell` find no cell where a grid's pitch is too fine to count its cells out to the point, rather than a cell with no width.

<!-- entry: fix -->
