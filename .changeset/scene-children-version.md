---
"@weasel-js/core": minor
---

`Scene.childrenVersion(parent)` tells a reader of a container's many children whether any of them, or the list, can have changed since it last looked.

It moves when a child is added, removed, moved in or out or reordered, when a child's own pose, data, flag or field is written, when a preview or a scroll shows a child otherwise, and when something a child derives from changes; it costs nothing on a write. A level-of-detail rung's `keeps` is handed the node's as `KeepReads.childrenVersion`, so it can hold what it made of the children while the number stands:

```ts
keeps: (node, children, { get, childrenVersion }) => {
  if (childrenVersion !== undefined && held?.version === childrenVersion) return held.ids;
  held = { version: childrenVersion, ids: children.filter((id) => isHeader(get(id))) };
  return held.ids;
}
```

A `HierarchicalAdapter` (and `SceneCanvasAdapter`) may answer it as `childrenVersion(parentId)`; `sceneToAdapter` does.

<!-- entry: api perf -->
