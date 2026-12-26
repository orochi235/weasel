---
'@weasel-js/routing': minor
'@weasel-js/editing': patch
---

A last-operation panel change an insert's dep declines keeps the original shape

`OngoingHandle.replay` may answer `false` when it committed nothing; the keeper then redoes the entry it undid and the panel reports the change as not made. The insert's replay answers `false` when its `insert` dep declines the new params.

```ts
handle.replay = (params) => {
  if (!commit(params)) return false;
};
```

<!-- entry: fix api -->
