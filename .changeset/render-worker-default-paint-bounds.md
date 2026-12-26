---
"@weasel-js/core": minor
---

`@weasel-js/core/render-worker` exports `defaultPaintBounds` and `PaintBoundsFn` beside `defaultDrawOne`, so a worker `drawOne` that wraps the default keeps culling without the main entry.

```ts
serveSceneRender({
  drawOne: (node, pose, view, ctx) => defaultDrawOne(node, pose, view, ctx),
  paintBounds: defaultPaintBounds,
});
```

<!-- entry: api -->
