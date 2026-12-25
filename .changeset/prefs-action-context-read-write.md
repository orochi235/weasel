---
'@weasel-js/prefs-kernel': major
---

An action's `run` is told the surface's reader and writer beside its path.

This is breaking for code that calls a `run` itself: `PrefActionContext` now requires `read` and `write`.

```ts
leaf.run({ path, read: (at) => source.valueAt(at).value, write: (at, value) => source.write(at, value) });
```

<!-- entry: breaking api -->
