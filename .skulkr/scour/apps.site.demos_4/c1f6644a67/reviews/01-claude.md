## Gesture grammar pad builds the drag event from threshold-time modifiers, not press-time ones
- where: apps/site/demos/GestureGrammarDemo.tsx:179 (onPointerMove)
- scenario: The user holds Alt, presses on the pad, lets go of Alt, then drags past the threshold. The demo builds the drag-stage `pointerdown` with `...modsOf(e)` from the move event, so it carries `altKey: false`, and the `drag {"mods":{"alt":true,...}}` row shows no match. The real dispatcher flushes the copy of the press it buffered (`packages/gestures/src/ui/inputEvent.ts:122`, "the copy the dispatcher buffers and flushes once movement crosses the drag threshold"), so press-time modifiers apply and that binding would match. The demo shows the grammar answering the opposite way to the engine. The reverse sequence (press, then hold Alt before crossing the threshold) gives a false match.
- evidence: read
- severity: low
- size: line
- cause: press modifiers not kept in `press.current`
- confidence: likely

## Gestures demo coordinates are 1px off the drawing, and the canvas overflows its 520px surface
- where: apps/site/demos/GesturesDemo.tsx:283 (onPointerDown / onPointerMove, via dragPointOf and clientToCanvas)
- scenario: `.ckd-canvas` gives the canvas `border: 1px` (apps/site/canvas-kit-demo.css:300). `dragPointOf` and `clientToCanvas` measure from `getBoundingClientRect()`, which is the border box (packages/routing/src/viewport/clientToCanvas.ts:20). The 2D context draws from the content box, so every traced point, marquee, radial center and threshold ring lands 1px right of and 1px below the pointer. The `.ckd-gestures-hit` overlay sits at `left: 180px; top: 120px` from the surface's corner, but `strokeRect(HX, HY, …)` draws the rect at 181/121. So in local-space mode the hit target and the purple rect are off by 1px, and a press at local (0, 0) draws its crosshair outside the drawn rect. The bordered canvas is 522×362 inside a `.ckd-gestures-surface` sized 520×360.
- evidence: read
- severity: low
- fix: apps/site/demos/GesturesDemo.tsx, apps/site/canvas-kit-demo.css
- size: line
- cause: border-box measurement vs content-box drawing
- confidence: likely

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

<!-- done: 2 findings, files read: 19 -->
