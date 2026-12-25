---
'@weasel-js/core': major
---

A pick on a worker-painted canvas uses the rung the worker drew for every node, custom rungs that walk their children included, and ignores a collapsed rung whose layer is now hidden

`LodSkips.rungOf(id)` now names any rung other than a plain `full`, not only one that skips children; ask the new `LodSkips.skips(id)` whether a node's children were skipped.

```ts
// before
const collapsed = lodSkips.rungOf(id) !== undefined;
// after
const collapsed = lodSkips.skips(id);
```

<!-- entry: breaking fix api -->
