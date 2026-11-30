## GeomDemo's curve and table ignore a dot cloned by Alt-drag, so the dragged dot leaves the curve behind
- where: apps/site/demos/GeomDemo.tsx:121 (centersOf)
- scenario: `presets.move` clones on Alt-drag (packages/editing/src/presets/transform.ts:44, "Alt-drag to clone it"). Alt-drag control point p1: a new node is minted and it is the clone that follows the pointer. `centersOf` iterates only `INITIAL`'s ids, so the curve, the boxes and the table stay on the original p1 while the dot under the cursor moves freely with no effect. After release the clone stays as an extra dot that does nothing. Either Alt-drag should not clone here (no clone binding) or the curve should read the nodes the scene actually holds.
- evidence: read
- severity: low
- fix: apps/site/demos/GeomDemo.tsx
- size: function
- cause: curve keyed to a fixed id list while the move preset can mint nodes
- confidence: likely

## GesturesDemo's cancel paths leave the overlay and readout claiming the gesture is still live
- where: apps/site/demos/GesturesDemo.tsx:315 (onPointerDown, threshold branch); also 206 (useDragRect), 215 (useDragRadial), 224 (click useDragGesture)
- scenario: in threshold mode, drag past 18px, then press Escape. `startThresholdDrag` handles Escape by canceling the session (packages/routing/src/interactions/thresholdDrag/thresholdDrag.ts:66) and calls `onCancel`, which the demo does not pass. The canvas keeps the green "engaged" line and the readout keeps "engaged ✓ · moved Npx". It should show that the drag was canceled. The same happens on a `pointercancel` in rect, radial and click modes: `rect.cancel()` / `radial.cancel()` do not run `onEnd`, so the dashed marquee or the radial arm stays drawn on the canvas. Only `onEnd` clears it.
- evidence: read
- severity: low
- fix: apps/site/demos/GesturesDemo.tsx
- size: function
- cause: no onCancel handlers; overlays are cleared only in onEnd
- confidence: likely

## GesturesDemo draws and hit-tests in two different boxes, about 1px apart
- where: apps/site/demos/GesturesDemo.tsx:352 (canvas) with apps/site/canvas-kit-demo.css:298 (.ckd-canvas border)
- scenario: `.ckd-canvas` has a 1px border. `dragPointOf` / `clientToCanvas` measure from `getBoundingClientRect()`, which is the border box. The canvas bitmap, though, is drawn in the content box, 1px further in. Every trace point, crosshair and marquee is therefore drawn 1px down and right of the pointer. In local-space mode, `.ckd-gestures-hit` sits at left 180 / top 120 of the surface, while the drawn rect sits at 181 / 121. The canvas is also 522px wide inside a 520px `.ckd-gestures-surface`. Points should land under the pointer.
- evidence: read
- severity: low
- fix: apps/site/demos/GesturesDemo.tsx, apps/site/canvas-kit-demo.css
- size: line
- cause: border-box rect used for coords while drawing in the content box
- confidence: likely

## HistoryDemo can mint a chip with hue 360, which is past the slider's max of 359
- where: apps/site/demos/HistoryDemo.tsx:64 (create → mint)
- scenario: `mint` computes `Math.round(hue % 360)`. "Add" passes `last.hue + 137.5`, and whenever the last hue is 222 that is 359.5, which rounds to 360. Hues step by +138 (mod 360) from 300, so they cover every multiple of 6, and 222 is one of them: pressing Add enough times reaches it. The readout then shows 360 while the `max={359}` slider pins at 359, and the first slider touch recolors the chip. The hue should wrap after rounding: `Math.round(hue) % 360`.
- evidence: read
- severity: low
- fix: apps/site/demos/HistoryDemo.tsx
- size: line
- cause: modulo applied before rounding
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

<!-- done: 4 findings, files read: 19 -->
