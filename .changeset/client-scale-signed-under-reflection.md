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

Telling which way each axis runs means reading every ancestor's computed `transform`, `scale`, and `rotate` up to `<html>`, on each measurement, pointer moves included. In Chromium on an M5 Max (teitou), `layoutBoxOf` went from 3.25 to 13.75 µs with 15 ancestors (7.75 at 5, 22.75 at 30), and `clientToCanvas` from 4.75 to 16.5 µs at 15: about 0.65 µs an ancestor, the browser's first style read of each. That is about 12 µs a move, under 0.1% of a frame, and it is kept because the alternatives are wrong: reading the axes once per press misses a mirror toggled mid-drag, and no signal says when a cached answer has gone stale. Raw runs: `tests/perf/recorded/layout-box-reflection-2026-12-26/`, bench `tests/perf/bench/layout-box.bench.browser.ts`.

<!-- entry: breaking fix -->
