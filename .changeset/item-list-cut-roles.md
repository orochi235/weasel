---
'@weasel-js/ui': minor
'@weasel-js/ui-logic': minor
---

An `ItemList` with cuts or group heads has a valid ARIA structure: each cut and head is a `row` of a `grid`, or a `listitem` of a plain list.

A selectable list with cuts or heads is now a `grid` rather than a `listbox`, which may own only options. `listMode` takes `split` for it.

<!-- entry: behavior -->
