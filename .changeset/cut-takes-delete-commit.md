---
'@weasel-js/editing': minor
---

`createClipboardCutAction({ commit })` builds Cut over the same removal a host gives `createDeleteAction`, so Cmd+X removes the way Delete does.

```ts
const commit = (ids, deps) => softDelete(ids, deps);
const actions = { delete: createDeleteAction({ commit }), 'clipboard.cut': createClipboardCutAction({ commit }) };
```

<!-- entry: api -->
