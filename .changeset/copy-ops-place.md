---
"@weasel-js/core": major
---

`copyOps` takes a callback answering the pose and, optionally, the data each copy is stored with.

The callback type `CopyPose` is now `PlaceCopy`, and it returns a `CopyPlacement`:

```ts
// before
copyOps(scene, ids, (id, node) => node.pose, 'Copy');
// after
copyOps(scene, ids, (id, node) => ({ pose: node.pose }), 'Copy');
```

<!-- entry: breaking api -->
