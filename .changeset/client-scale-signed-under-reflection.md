---
'@weasel-js/gestures': major
'@weasel-js/routing': major
'@weasel-js/core': major
---

Pointer coordinates on a canvas or element mirrored by an ancestor (`scaleX(-1)`, `scale: -1 1`) run the way the element is drawn

`clientScaleOf`, `shownLayoutOf` and a `LayoutBox`'s `scale` are negative on an axis a reflection runs backward, and a `LayoutBox`'s `left`/`top` is where the element's own (0, 0) is drawn: its right edge under `scaleX(-1)`. `clientToCanvas`, `canvasToClient` and `clientToCanvasRect` need no change. Code that multiplies a size by the scale takes its absolute value, and code that wants the box's visual corner reads `drawnRectOf(box)`:

```ts
const w = box.width * box.scale.x;                 // before
const w = box.width * Math.abs(box.scale.x);       // after
const { left, top, width, height } = drawnRectOf(box); // the client rect it is drawn over
```

<!-- entry: breaking fix -->
