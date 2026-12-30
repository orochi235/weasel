---
'@weasel-js/prefs-schema': minor
'@weasel-js/prefs': minor
---

A prefs store can read several sources as layers, the nearest one with a value winning.

```ts
openPrefs(schema, {
  layers: [{ name: 'project', storage: project }, { name: 'user', storage, prefix }, { name: 'shipped', values }],
  writes: 'user',
});
```

`get`, `set`, `reset`, and the rest take a `layer`. `setLayer` gives one other storage while the store is open. A leaf's `layers` names the only ones that may hold it.

<!-- entry: rank=90 new api -->
