---
"@weasel-js/core": major
---

Inside `scene.batch`, changing a stack throws: `restoreHistory`, `history.clear`, `prune`, `dropRedo`, `switchBranch`, `dropBranch` and `restore`, and a journal's `dropRedo`.

A batch that throws reverts its edits, and it could not put back a stack one of these changed beneath it. Make these calls outside the batch:

```ts
scene.batch('Edit', () => { /* edits */ });
scene.history.dropRedo(); // not inside the batch
```

<!-- entry: breaking fix -->
