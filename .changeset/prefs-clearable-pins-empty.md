---
'@weasel-js/prefs': minor
---

A cleared clearable pref stays empty across reloads, where it used to return to its default or Auto; `reset` still returns it there.

Setting it to `undefined`, or turning Auto off where it reads nothing, clears it.

A cleared leaf is stored as its own record, so `isSet` reads true for it. A `PrefsMigration` is handed the cleared leaves as a third argument, a set of paths to rename as it renames `auto`'s:

```ts
const migration: PrefsMigration = (records, auto, empty) => {
  if (empty?.delete('view.old')) empty.add('view.new');
};
```

<!-- entry: fix data api -->
