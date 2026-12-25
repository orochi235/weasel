---
'@weasel-js/routing': major
---

A second finger pressing a control-drag root is offered to its drags, so it takes over a floating box or a scrolling run as a second mouse or pen does

`useControlDrags` treats each touch as a pointer of its own: no pinch is made of two fingers on a control, and one finger's lift leaves the other's drag alone. A `ControlDrag.begin` that must ignore a second finger refuses it itself, as the kit's edits and `createSweepDrag` do:

```ts
begin(press, ctx) { if (running) return null; /* … */ }
```

<!-- entry: fix breaking -->
