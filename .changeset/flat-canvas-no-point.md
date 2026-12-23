---
'@weasel-js/core': major
'@weasel-js/diagram': major
'@weasel-js/gestures': major
'@weasel-js/guides': patch
'@weasel-js/hud': major
'@weasel-js/labkit': patch
'@weasel-js/minimap': patch
'@weasel-js/prefs-editor': patch
'@weasel-js/routing': major
'@weasel-js/ui': major
'@weasel-js/forge': patch
---

A client point maps to `null` in a canvas a transform flattens, where it used to map far away or to `NaN`

While an ancestor's `scaleX(0)` or `scaleY(0)` collapses a canvas, no client point lies in it. A hover, move, or wheel
there is skipped. A drag in progress keeps its last point, and a release or a cancel ends it there. These answer
`null`, so check for it before reading a point:

- `clientToCanvas`, `clientToCanvasRect`, `scrolledPlaceOf`, and `dragPointOf`
- `clientToWorld` on a canvas's handle, and `ViewTarget.world`
- `Hud.toCanvas`
- `Plot2DHandle.clientToPlot` and `clientToModel`

```ts
const [x, y] = clientToCanvas(canvas, e.clientX, e.clientY); // before
const at = clientToCanvas(canvas, e.clientX, e.clientY);     // after
if (!at) return;
const [x, y] = at;
```

A mapping you supply (`clientToWorld`, `clientToLocal`, a recognizer's `toWorld`, or a `ReorderLine`'s `pointer`) can
answer `null` too.

<!-- entry: breaking api -->
