## GesturesDemo's drag readout prints raw fractional client coordinates
- where: apps/site/demos/GesturesDemo.tsx:211 (drag onMove)
- scenario: in "drag" mode on Chrome/Edge (PointerEvent clientX/clientY are doubles, fractional on HiDPI or zoomed pages) → readout shows `client (312.66668701171875, 140.3333282470703)`, widening and reflowing the readout line every move; the world and Δ figures beside it go through `fmt`, so the client pair should too
- evidence: read
- severity: low
- size: line
- cause: `fmt` skipped on clientX/clientY
- confidence: likely

## The local-space rect's geometry is set in two places, the TSX constants and the stylesheet
- where: apps/site/demos/GesturesDemo.tsx:27 (HX, HY, HW, HH)
- scenario: `.ckd-gestures-hit` in apps/site/canvas-kit-demo.css:531 hard-codes left 180 / top 120 / 160×110 while the canvas draws the rect from HX/HY/HW/HH; editing either one alone puts the hit target somewhere other than the drawn rect, and the readout's "local" coords stop matching it. One definition (e.g. CSS custom properties set from the constants, or positioning from the constants) should drive both
- evidence: read
- severity: low
- fix: apps/site/demos/GesturesDemo.tsx, apps/site/canvas-kit-demo.css
- size: function
- cause: one decision answered in two places
- confidence: sure

## Switching GesturesDemo's mode mid-drag strands the running controller
- where: apps/site/demos/GesturesDemo.tsx:340 (selectMode)
- scenario: press on the canvas in "drag" (or rect/radial/click) mode, keep the button held, and change the SegmentedBar from the keyboard → `modeRef` changes, so the release calls the new mode's `end()` and the old controller's gesture is never ended or canceled; its later callbacks keep writing state for a mode no longer shown. `selectMode` should cancel the active controller before switching
- evidence: read
- severity: low
- size: function
- cause: mode switch does not cancel the in-flight gesture
- confidence: likely

## Kernel3dDemo drops a whole grid line or face when one vertex is behind the camera
- where: apps/site/demos/Kernel3dDemo.tsx:62 (groundGrid), apps/site/demos/Kernel3dDemo.tsx:101 (solidsLayer face loop)
- scenario: orbit or dolly the camera close enough that it sits over the ±5 ground grid (or near a box) → any grid line with one endpoint at w ≤ 0.01 vanishes entirely instead of being clipped at the near plane, so lines blink out as the view moves; same for a box face with one corner behind the eye
- evidence: read
- severity: low
- size: function
- cause: no near-plane clipping, segment rejected whole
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

<!-- done: 4 findings, files read: 19 -->
