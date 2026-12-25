---
"@weasel-js/core": major
---

`scene.history.recordEntry` and a scene journal's `recordEntry` throw inside `scene.untracked`, as `applyBatch` and `history.applyOps` already do, rather than putting an untracked write in an undo entry.

Record the entry outside the `untracked` call:

```ts
scene.untracked(() => preview());
scene.history.recordEntry(ops, 'Move'); // not inside untracked()
```

<!-- entry: breaking fix -->
