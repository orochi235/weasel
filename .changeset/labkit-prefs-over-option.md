---
'@weasel-js/labkit': minor
---

`f.prefs` takes the same `{ over }` option as `f.schema`, so a schema exported with `prefsFromConfig` reads back with the schema it was drawn over, its conditions on that schema's settings intact.

```ts
const again = f.prefs(prefsFromConfig(resolved), { over: preferences });
```

<!-- entry: fix api -->
