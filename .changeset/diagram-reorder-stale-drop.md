---
'@weasel-js/diagram': minor
---

A reorder drag changes nothing on release if its member changed parent, or a sibling was added or removed, during the drag.

`ReorderOptions.stands` makes that check for any reorder, and `ReorderSlots.sequence` is handed back in `ReorderMove.sequence`.

<!-- entry: fix api -->
