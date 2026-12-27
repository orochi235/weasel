---
"@weasel-js/core": major
---

A drag hook requires `initScratch` when its scratch type is one an empty object does not satisfy

This breaks the types of `useDragGesture<T>`, `useDragRect<T>`, and `useDragRadial<T>` calls that name a scratch with required fields and leave out `initScratch`. Pass one that builds it:

```ts
useDragRect<{ points: Point[] }>({
  initScratch: () => ({ points: [] }),
  onMove: (ctx) => { ctx.scratch.points.push(ctx.current); },
});
```

A hook with no scratch type, or one whose fields are all optional, needs no change. `UseDragGestureOptions`, `UseDragRectOptions`, and `UseDragRadialOptions` are now type aliases, so an interface can no longer extend one with a type parameter of its own. `DragScratchInit` and `DragHookArgs` are exported for a hook that wraps one of these.

<!-- entry: breaking fix api -->
