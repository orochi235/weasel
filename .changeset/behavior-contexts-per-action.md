---
"@weasel-js/core": major
"@weasel-js/editing": major
---

Resize, insert, and lasso behaviors each get a context of their own, so a constraint reads the resize's one box by name and an insert behavior sees no adapter when there is no scene.

`ActionBehavior` takes the context its hooks receive as a fifth parameter. Move, clone, and rotate keep `GestureContext`, a pose per dragged id; the fields every action shares are `GestureContextBase`. A resize constraint (`BoundsConstraint`) gets `ResizeGestureContext`, which holds one box for the whole selection as `startBox` and `currentBox` rather than a map keyed by the first selected id. An `InsertBehavior` gets `InsertGestureContext`, with the drag's `start` and `current` points and an `adapter` that is absent when the insert runs with no scene. A `LassoSelectBehavior` gets `LassoSelectGestureContext`, with its `start` and `current` pose and a `LassoSelectAdapter`. Code that read these through `origin` and `current` maps changes:

```ts
// Before
const resize: BoundsConstraint<Bounds> = { onMove: (ctx) => { const box = ctx.origin.get(ctx.draggedIds[0]!); /* … */ } };
const insert: InsertBehavior<unknown> = { onStart: (ctx) => { ctx.origin.set('gesture', { x: 0, y: 0 }); ctx.adapter.getChildren(null); } };
const lasso: LassoSelectBehavior = { onEnd: (ctx) => { const shift = (ctx.origin.get('gesture') as LassoSelectPose).shiftHeld; /* … */ } };

// After
const resize: BoundsConstraint<Bounds> = { onMove: (ctx) => { const box = ctx.startBox; /* … */ } };
const insert: InsertBehavior<unknown> = { onStart: (ctx) => { ctx.start = { x: 0, y: 0 }; ctx.adapter?.getChildren(null); } };
const lasso: LassoSelectBehavior = { onEnd: (ctx) => { const shift = ctx.start.shiftHeld; /* … */ } };
```

<!-- entry: rank=10 fix breaking api -->
