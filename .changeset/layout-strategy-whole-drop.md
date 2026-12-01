---
'@weasel-js/core': major
'@weasel-js/guides': major
'@weasel-js/diagram': major
'@weasel-js/editing': major
---

A `LayoutStrategy` sees a drag of several children as one drop, in one call to `getDropTargets`, `reflowPoses`, `commitDrop` and `acceptsDrop`.

Breaking for anyone implementing `LayoutStrategy`: those hooks take a `LayoutDrop` (`{ members }`, every dragged child in drag order, each with a `probe`) in place of one `LayoutDragged`, and `children` is the container without any member. A drop target says where the first member lands, and the snap picks one at its probe; `reflowPoses` returns every member's landing beside the children it moves. `dropOpsFor` turns those poses into a drop's ops.

```ts
// before
getDropTargets(container, children, dragged) { /* one child */ },
commitDrop(container, children, dragged, target) { return [ops.setPose({ id: dragged.id, from: dragged.originPose, to: target.pose })]; },
// after
getDropTargets(container, children, drop) { const lead = drop.members[0]; /* … */ },
reflowPoses: landed,
commitDrop: (container, children, drop, target) =>
  dropOpsFor(children, drop, landed(container, children, drop, target), { drop: 'Drop', shift: 'Shift' }),
```

<!-- entry: rank=10 breaking api -->
