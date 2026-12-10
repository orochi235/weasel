## GesturesDemo: Escape and window blur never cancel a drag, rect, radial or click-vs-drag gesture, though the demo says they do
- where: apps/site/demos/GesturesDemo.tsx:77 (canceled / onPointerDown routing)
- scenario: in the "drag", "drag-rect", "radial" or "click vs drag" mode, press on the canvas, drag, and press Escape (or Cmd+Tab away). Nothing happens: the marquee or trace keeps following the pointer and commits on release. The comment on `canceled` says "pointercancel, Escape, a blur" cancel the gesture, and only the threshold mode actually does it, because `startThresholdDrag` listens for Escape itself. `useDragGesture`, `useDragRect` and `useDragRadial` add no key or blur listeners (no `keydown`/`blur`/`Escape` in packages/core/src/interactions/gestures outside pointerDrag), and the demo routes only pointercancel and lostpointercapture to `cancel()`.
- evidence: read
- severity: low
- fix: apps/site/demos/GesturesDemo.tsx
- size: function
- cause: cancel routed only from pointer events
- confidence: sure

## GesturesDemo: a missed release locks the canvas until the mode changes
- where: apps/site/demos/GesturesDemo.tsx:177 (onPointerDown)
- scenario: start a drag in any canvas mode, and let the release never reach the canvas (released after Cmd+Tab to another app, or in "local-space"/"drag + drop" mode pressed on the bare canvas, where nothing captures, and released outside it). `pointer.current` keeps the mouse's pointerId. Every later press is then dropped by `pointer.current !== null`, and moves are ignored because `buttons & 1` is 0, so the canvas stops answering until another mode is picked. A fresh `pointerdown` from the same pointerId shows the earlier release was missed. It should end or cancel the stale gesture and start a new one, not be ignored.
- evidence: read
- severity: low
- fix: apps/site/demos/GesturesDemo.tsx
- size: line
- cause: stale pointer id blocks same-id press
- confidence: likely

## GestureGrammarDemo: a missed release leaves the pad dead
- where: apps/site/demos/GestureGrammarDemo.tsx:186 (onPointerDown)
- scenario: same shape as the previous finding. If the pad sees neither pointerup nor pointercancel for a press, for example because capture was lost without a cancel (there is no `onLostPointerCapture` handler), `press.current` stays set. Every later press is then ignored by `|| press.current`, and `engaged` stays true if the press had become a drag, so the phase-gated specs match wrongly until the page reloads.
- evidence: read
- severity: low
- fix: apps/site/demos/GestureGrammarDemo.tsx
- size: line
- cause: no lostpointercapture reset, same-id press ignored
- confidence: likely

## GestureGrammarDemo: two quick drags log a doubleclick
- where: apps/site/demos/GestureGrammarDemo.tsx:217 (onDoubleClick)
- scenario: drag on the pad twice in quick succession, near the same spot. Pointer capture keeps both press and release on the pad, so the browser fires `click` twice and then `dblclick`. The demo correctly emits no click for a drag, but it passes the native `dblclick` straight through, so the log shows `doubleclick` and the `doubleClick` spec matches after two drags with no click at all. The double click should be dropped when either press was a drag.
- evidence: read
- severity: low
- size: function
- cause: native dblclick not gated on the drag state
- confidence: likely

## Files read
apps/site/demos/GeomDemo.tsx
apps/site/demos/GestureGrammarDemo.module.css
apps/site/demos/GestureGrammarDemo.tsx
apps/site/demos/GesturesDemo.draw.ts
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
apps/site/demos/KeymapDemo.module.css

<!-- done: 4 findings, files read: 21 -->
