---
"@weasel-js/history": minor
---

A saved coalesced history entry keeps which ops stand for the same edit, so undo and redo work the same after a reload. `SerializedHistoryEntry` has a new optional `runs`, typed `SerializedRun[]`. Snapshots without it still load. Code that adds, removes, or reorders the ops of a saved entry should delete its `runs`.

<!-- entry: fix api data -->
