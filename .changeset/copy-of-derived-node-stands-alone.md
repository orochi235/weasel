---
'@weasel-js/core': major
'@weasel-js/editing': major
---

Duplicate and the Alt-drag clone store a derived node whose sources are not all copied as a plain node, offset from the pose or path it showed, following nothing

A copy deriving its pose or path from nodes left behind used to keep the link, or bring copies of its hidden sources, so its offset could vanish. Now it loses `derivePose`, `derivePath` and the uncopied `dependsOn` ids, and a derived path is kept as `data.path` in a box fit to it. A node copied with all its sources still follows their copies. `derivedSources` is gone, and `copyOps`'s `PlaceCopy` callback takes `(id, node, isRoot)`:

```ts
copyOps(scene, ids, (id, node, isRoot, source) => …); // before
copyOps(scene, ids, (id, node, isRoot) => …);         // after: node is already the plain copy where it stands alone
```

<!-- entry: breaking fix behavior api -->
