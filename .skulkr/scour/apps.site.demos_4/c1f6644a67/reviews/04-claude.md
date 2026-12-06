## The local-space rect's position and size are defined twice, in TS and in the site stylesheet
- where: apps/site/demos/GesturesDemo.tsx:27 (HX, HY, HW, HH)
- scenario: the canvas draws the `handle` mode's rect from `HX/HY/HW/HH` (180, 120, 160, 110) and the readout cites `HW×HH`, but the hit-target `<div className="ckd-gestures-hit">` that `useHandleDrag` measures from is placed by `apps/site/canvas-kit-demo.css:531` with hard-coded `left: 180px; top: 120px; width: 160px; height: 110px`. Change one and the drawn rect, the crosshair (`HX + l.x`) and the element whose local origin the readout reports drift apart, so "origin is the rect's top-left" stops being true. The two should share one definition, for example CSS custom properties set from the constants, or the box placed from the constants.
- evidence: read
- severity: low
- fix: apps/site/demos/GesturesDemo.tsx, apps/site/canvas-kit-demo.css
- size: line
- cause: one geometry in two places
- confidence: sure

## The grammar pad's drag dispatch carries the modifiers held at the threshold crossing, not the ones held at the press
- where: apps/site/demos/GestureGrammarDemo.tsx:186 (onPointerMove)
- scenario: the recognizer buffers the drag's `pointerdown` with the modifiers of the press (`packages/gestures/src/recognizer/recognizerModel.fixture.ts:98`, where `press: { ..., ...modsOf(s) }` is captured at down). The demo builds that event from `modsOf(e)` of the move that crossed the threshold. If you press with Alt held and let Alt go before moving past the threshold, the table marks `drag {"mods":{"alt":true,...}}` as not matching and plain `drag` as matching. A real dispatcher does the opposite. The demo says it shows how specs match, so here it shows the wrong answer. The press's modifiers should be stored in `press.current` and reused.
- evidence: read
- severity: low
- size: line
- cause: modifiers sampled at move instead of press
- confidence: likely

## Switching mode mid-gesture leaves the previous mode's controller or threshold drag running
- where: apps/site/demos/GesturesDemo.tsx:340 (selectMode)
- scenario: `selectMode` clears the overlay refs and changes `modeRef` but never calls `cancel()` on the active `drag`/`click`/`rect`/`radial` controller, and it never keeps or cancels the `ThresholdDragHandle` that `startThresholdDrag` returns. Suppose the mouse is held in `threshold` mode and the SegmentedBar is moved with the keyboard. The threshold drag's `onMove` keeps calling `setReadout` and `draw()`, so the new mode's hint is overwritten. After a switch from `drag`, the release goes to the new mode's controller and `drag` is never ended. It stays mid-gesture until its next `start`.
- evidence: read
- severity: low
- size: function
- cause: mode switch doesn't cancel the gesture in flight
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

<!-- done: 3 findings, files read: 19 -->
