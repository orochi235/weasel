---
"@weasel-js/labkit": minor
---

A split value (`.per('mode')`) in `sectionTree`'s rail shows its per-option controls, its selector named by where the rail draws it.

Write a value the form hands back through the new `configValueFor`, which names a split value's selector by its config path again:

```ts
onChange={(path, value) => setConfig(tree.pathAt(path), tree.configValueFor(value))}
```

<!-- entry: fix api -->
