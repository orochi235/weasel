---
'@weasel-js/core': minor
'@weasel-js/editing': patch
---

Animating a pose with a `lerp` and no axes records one undo entry, or none with `recordOp: false`

A hand-written adapter gets the same by answering the new optional `untracked`, which runs a write the store does not
record: `untracked: (fn) => scene.untracked(fn)`.

<!-- entry: fix api -->
