---
'@weasel-js/routing': minor
---

`MenuSources.begin` opens an ongoing action for a menu, as the actions registry's `begin` does. A change in its settings submenu opens it there and commits at once. Without it, the change goes to `trigger`, which never runs an ongoing action.

```ts
createMenuHost({ ...sources, begin: (id, params) => registry.begin(id, params) });
```

<!-- entry: api -->
