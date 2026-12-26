---
'@weasel-js/svg': patch
---

A stroke written as its outline no longer takes its group's fill opacity

A path inheriting a group's translucent fill, whose stroke is written as a filled outline beside it (per-vertex
widths, a nib), had that outline drawn at the group's `fill-opacity`, because only the path's own element was meant
to inherit. An element that states a paint's color now has the rest of that paint reset to its initial values.

<!-- entry: fix visual -->
