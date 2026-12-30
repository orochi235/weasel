---
'@weasel-js/prefs-schema': minor
'@weasel-js/prefs': minor
---

An option of a scoped pref can follow a parent, reading its value until it holds its own.

An enum names each option's `parent`, which may be one of its `groups`. For a selector the schema admits, a store takes `lineage`:

```ts
openPrefs(schema, { storage, prefix, lineage: { repo: (id) => parentOf(id) } });
```

`PREF_ELSE` in `at` names the shared value. `prefsCss` writes a block for each value that follows. A schema with no parents reads as it did.

<!-- entry: rank=80 new api -->
