---
"@weasel-js/core": major
---

The contexts and overlays of `useDragGesture`, `useDragRect`, and `useDragRadial` are typed read-only

This breaks code that assigns a field of one, or edits a point or bounds inside one. `useDragRect` moves a corner through `setStart` and `setCurrent`, and its `start` and `current` are now copies:

```ts
useDragRect({
  onMove: (ctx) => {
    // was: ctx.current.x = snap(ctx.current.x);
    ctx.setCurrent({ ...ctx.current, x: snap(ctx.current.x) });
  },
});
```

`ctx.scratch` cannot be replaced, and its contents are still yours to change.

<!-- entry: breaking fix -->
