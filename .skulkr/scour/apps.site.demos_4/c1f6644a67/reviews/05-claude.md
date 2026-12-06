# Findings: apps.site.demos.part2_2

## A second pointer restarts the gesture in flight, and both pointers' moves feed it
- where: apps/site/demos/GesturesDemo.tsx:283 (onPointerDown / onPointerMove)
- scenario: on a touch screen (the canvas has `touch-action: none` from `.ckd-canvas`), put one finger down in drag, click or rect mode, then a second. `onPointerDown` has no guard for a press already in flight and calls `drag.start` again; `useDragGesture.start` replaces its state when one is live (`dragGesture.ts:114`, `restart`), so the trace restarts at the second finger. `onPointerMove` ignores `pointerId`, so moves from both fingers interleave and the trace zigzags between them. The first finger to lift calls `end()` and ends the gesture for both. In threshold mode each press opens its own `startThresholdDrag` session, and they draw over each other. The demo should follow its first pointer only, as `useHandleDrag` does (`handleDrag.ts:199`, "a second button or finger mid-drag is not a new drag").
- evidence: read
- severity: low
- fix: apps/site/demos/GesturesDemo.tsx
- size: function
- cause: no active-pointer id tracked
- confidence: likely

## The drag event reads its modifiers at the threshold move, not at the press
- where: apps/site/demos/GestureGrammarDemo.tsx:186 (onPointerMove)
- scenario: hold Shift, press on the pad, release Shift, then drag past the threshold. The demo emits the drag's `pointerdown` with `modsOf(e)` taken from the move event, so Shift is missing and a `drag ?shift` / `drag +shift` row doesn't match the way the dispatcher's would. The dispatcher replays the buffered press event, with the modifiers held at the press (`match.ts:170`: "dispatched … again from the buffer once the drag threshold releases it"). The demo already takes the press's point for `bodyAt(p.x, p.y)`, but not the press's modifiers. Fix: store the press's modifiers in `press.current` and emit those.
- evidence: read
- severity: low
- fix: apps/site/demos/GestureGrammarDemo.tsx
- size: line
- cause: modifiers taken from the wrong event
- confidence: sure

## Add can mint a chip with hue 360, which the 0–359 slider can't show
- where: apps/site/demos/HistoryDemo.tsx:63 (create → mint)
- scenario: `mint` stores `Math.round(hue % 360)`, and `add` passes `last.hue + 137.5`. When the last chip's hue is 222, `359.5 % 360` rounds to 360. To get there, recolor the last chip to 222 with the slider and press Add. The new chip's readout says 360, but the slider (`max={359}`) puts its thumb at 359. Moving the slider then records a recolor from 360, so the chip's value never returns to the 0–359 range the control covers. Fix: round before the modulo (`Math.round(hue) % 360`).
- evidence: read
- severity: low
- fix: apps/site/demos/HistoryDemo.tsx
- size: line
- cause: rounding after the modulo
- confidence: sure

## Files read
apps/site/demos/GeomDemo.tsx
apps/site/demos/GestureGrammarDemo.module.css
apps/site/demos/GestureGrammarDemo.tsx
apps/site/demos/GesturesDemo.tsx
apps/site/demos/HandleLockLabDemo.module.css
apps/site/demos/HandleLockLabDemo.tsx
apps/site/demos/HandleSnapLabDemo.tsx
apps/site/demos/HistoryDemo.module.css
apps/site/demos/HistoryDemo.tsx
apps/site/demos/HudContextMenuDemo.tsx
apps/site/demos/HudDemo.tsx
apps/site/demos/HudGalleryDemo.tsx
apps/site/demos/IconsDemo.module.css
apps/site/demos/IconsDemo.tsx
apps/site/demos/ImageDemo.tsx
apps/site/demos/IngestionDemo.tsx
apps/site/demos/InsertDemo.tsx
apps/site/demos/Kernel3dDemo.module.css
apps/site/demos/Kernel3dDemo.tsx

<!-- done: 3 findings, files read: 19 -->
