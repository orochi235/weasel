---
'@weasel-js/renderer': major
'@weasel-js/core': major
---

`createTilePattern`'s `draw` callback is typed as getting the `OffscreenCanvasRenderingContext2D` it always got.

This is breaking for code that annotates the callback or its parameter with the old `CanvasRenderingContext2D` type. `drawTileShapes` now takes either context.

```ts
// before
const draw = (oc: CanvasRenderingContext2D, size: number) => { /* … */ };
// after
const draw = (oc: OffscreenCanvasRenderingContext2D, size: number) => { /* … */ };
createTilePattern({ size: 8, draw });
```

<!-- entry: breaking fix api -->
