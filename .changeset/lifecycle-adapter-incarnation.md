---
'@weasel-js/core': minor
---

An `animateLifecycle` exit ends when its node is deleted some other way, and a node put back under the same id, as by undo, is left alone.

`LifecycleAdapter` has an optional `incarnation(id)` that tells the two nodes apart: a token that stays the same while a node is in the document and differs each time its id enters again. `sceneToAdapter` provides it; a hand-written adapter without it still has whatever the id names removed when the exit ends.

<!-- entry: fix api -->
