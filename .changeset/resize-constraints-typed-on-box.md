---
"@weasel-js/core": major
"@weasel-js/editing": major
---

Resize constraints are typed on the box a resize shapes, `BoundsConstraint<Bounds>`, rather than promising a node's own pose fields.

`ResizeOptions`, `ResizePolicy` and `UseResizePolicyDepSourceOptions` lose their pose type parameter, and `clampMinSize` takes none. A constraint reading a field outside `{x, y, width, height}` from its proposal or `ctx.origin` was reading `undefined`; read it from the scene instead.

```ts
// before
const min = clampMinSize<MyPose>({ minWidth: 20, minHeight: 20 });
const opts: ResizeOptions<MyPose> = { behaviors: [min] };
// after
const min = clampMinSize({ minWidth: 20, minHeight: 20 });
const opts: ResizeOptions = { behaviors: [min] };
```

<!-- entry: fix breaking -->
