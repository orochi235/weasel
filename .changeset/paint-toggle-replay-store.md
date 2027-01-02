---
"@weasel-js/editing": minor
"@weasel-js/routing": minor
---

Draw preserves the paint saved by a none toggle across recording replay.

A layered tool option store can implement `backingFor(owner)` to identify the owner’s current and persistent stores. Active paints track saved colors separately for each backing store.

<!-- entry: fix api -->
