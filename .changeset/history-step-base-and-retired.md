---
'@weasel-js/history': minor
---

`History.observe` reports each entry's `baseOps`, and a push's `retired` redo entries

`step.entries[i].baseOps` is what an undo of the entry inverts, which differs from `ops` once an edit has coalesced
into it. `step.retired` lists the entries a push took off the redo stack, evicted or kept as a branch.

<!-- entry: api -->
