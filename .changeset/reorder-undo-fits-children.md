---
'@weasel-js/core': minor
---

Undoing a reorder, move-to-index or child-order op restores the order it replaced to fit the children there now, and a failed undo rolls back to the order it found.

`createSetChildOrderOp` takes `fit: true` to read its orders that way: ids no longer children are left out, children added since keep their place, and a parent that is gone is skipped. Without it, an order naming a non-child still throws.

<!-- entry: fix api data -->
