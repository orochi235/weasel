---
'@weasel-js/core': major
---

A pick on a worker-painted canvas uses the worker's rung for every node, and none whose layer is now hidden

`LodSkips.rungOf(id)` now names any rung other than a plain `full`, not only one that skips children; ask the new `LodSkips.skips(id)` whether a node's children were skipped.

```ts
// before
const collapsed = lodSkips.rungOf(id) !== undefined;
// after
const collapsed = lodSkips.skips(id);
```

<!-- entry: breaking fix api -->
