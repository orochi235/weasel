---
'@weasel-js/diagram': minor
---

A reorder drag whose member changed parent, or whose siblings were added or removed mid-drag, changes nothing on release and drops its preview.

`ReorderOptions.stands` makes that check for any reorder, and `ReorderSlots.sequence` is handed back in `ReorderMove.sequence`.

<!-- entry: fix api -->
