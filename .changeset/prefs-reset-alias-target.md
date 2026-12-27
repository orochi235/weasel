---
'@weasel-js/prefs': minor
'@weasel-js/ui': minor
'@weasel-js/labkit': minor
---

Resetting an alias's row or a group holding one puts back the leaf the alias points at, at that leaf's own default.

This holds where the form's own schema has another leaf, or another alias, at the target's path. A source of your own takes the leaf a reading is for, and the leaf a row's reset names:

```ts
valueAt(path, leaf) // read `path` as `leaf` shows it, where given
reset(targets) // each a path, or `{ path, leaf }`; `resetPathOf(target)` gives the path
```

<!-- entry: fix api -->
