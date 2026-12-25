---
'@weasel-js/core': major
---

`PathEditOther` is either an update or a removal: a removal can no longer carry a `path` or `data` that would be dropped

Where two extensions answer for one node, their updates merge and a removal from either wins. An extension returning `{ id, remove: true, path, data }` no longer typechecks: return the removal alone.

```ts
// before
others.push({ id, remove: true, data: { constraintLink } });
// after
others.push({ id, remove: true });
```

<!-- entry: breaking fix -->
