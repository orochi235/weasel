---
'@weasel-js/routing': minor
---

In the schema `toolOptionsPrefs` makes, an option bounded or shown by another tool option reads it where the schema keeps it

Give `spec.base` the path the group is mounted at, the same one `prefsToolOptionValues` takes:

```ts
const schema = { name: 'App', children: { tools: toolOptionsPrefs(tools, { base: 'tools' }) } };
const values = prefsToolOptionValues(store, 'tools');
```

<!-- entry: fix api -->
