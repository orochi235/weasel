---
'@weasel-js/editing': major
'@weasel-js/path-tools': major
---

`BooleansAdapter` and `CreateOutlinesAdapter` must say how they commit: `applyOps`, or all of `insertNode`, `removeNode`, and `setSelection`.

An adapter with neither used to type-check and then throw at the first commit. Both now take their commit half from the new `NodeReplaceCommit` type, and their reads are exported on their own as `BooleansReads` and `CreateOutlinesReads`. `previewBooleanOp` and `resolveBooleanOperands` take only `BooleansReads`.

```ts
const adapter: BooleansAdapter = {
  ...reads,
  applyOps: (ops, label) => history.apply(ops, label),
  // or: insertNode, removeNode, and setSelection
};
```

<!-- entry: breaking api -->
