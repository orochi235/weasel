---
'@weasel-js/guides': minor
---

Guide ops carry a name and args, and `rebuildGuideOp(store, name, args)` makes them again over a live guide store.

Pass it as `RestoreOptions.rebuildOp` when restoring a history serialized with `keepSessionOnly`; a saved document
still leaves guide steps out.

```ts
scene.restoreHistory(stack, { rebuildOp: (name, args) => rebuildGuideOp(guides, name, args) });
```

<!-- entry: api -->
