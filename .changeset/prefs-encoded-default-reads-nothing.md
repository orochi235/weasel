---
'@weasel-js/prefs': major
'@weasel-js/prefs-kernel': major
'@weasel-js/prefs-schema': major
---

A prefs store reads a leaf with an `encoding` as `undefined` when it holds nothing, not as the choice its control shows.

`get`, `values`, and `usePref` give such a leaf in its stored form, and `PrefValueOf` now includes `undefined` for it. Give a read a fallback, or bind a control through `usePrefToggle` or `usePrefChoice`, which show the default:

```ts
const weight = store.get('weight') ?? 400;
```

Writing `undefined` pins the leaf at nothing, as it does for one whose default is `undefined`.

<!-- entry: breaking fix -->
