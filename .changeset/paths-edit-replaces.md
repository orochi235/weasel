---
'@weasel-js/geom': minor
---

`constrainPathsEdit` can enforce a new constraint list with `PathsEditItem.replaces`

Constraints that did not hold before an edit are normally left out of the solve. With `replaces: true` on an item, every
constraint in that item's list has to hold after the edit, whether or not it held before.

<!-- entry: api -->
