## MenuDemo never gives the controller pointer points or panel rects, so the submenu's diagonal-aim grace never runs
- where: apps/site/demos/MenuDemo.tsx:74 (Panels, onPointerEnter)
- scenario: open the menu, hover "Export" so its submenu opens beside it, then move the pointer diagonally down-right toward "PDF". The path crosses the "Show grid" row first. `controller.hover(level, index)` is called with no `point`, and `setPanel` is never called, so `hover` skips its `headingIntoChild` check (`if (point && …)` in packages/menu/src/controller.ts:158). "Show grid" takes the highlight and the Export submenu closes before the pointer reaches it. It should stay open through the grace period, as the menu model supports. Leaving a row for panel padding also never sends `hover(level, null)`.
- evidence: read
- severity: medium
- fix: apps/site/demos/MenuDemo.tsx
- size: function
- cause: demo drops hover point and panel rects
- confidence: sure

## PaintKindsDemo builds draw-command fills by hand and emits `fill: { paint: undefined }` when a paint can't be resolved
- where: apps/site/demos/PaintKindsDemo.tsx:20 (swatches)
- scenario: for a seeded paint that `commandPaint` can't resolve (it returns `null`), the demo emits `{ kind: 'path', fill: { paint: undefined } }` instead of leaving the fill off. `commandFill` (packages/renderer/src/patterns/commandPaint.ts:23) already answers this and returns `null`, so the demo is a second pathway that disagrees with it at the null case.
- evidence: read
- severity: low
- fix: apps/site/demos/PaintKindsDemo.tsx
- size: line
- cause: duplicate of commandFill
- confidence: likely

## The path lab demos ship without undo/redo for their controls
- where: apps/site/demos/PathConstraintsLabDemo.tsx:107 (constraintsInstrument), apps/site/demos/PathDirectionLabDemo.tsx:80 (directionInstrument)
- scenario: change "C adds" or "Length" in the constraints lab, or toggle "Direction arrows" in the direction lab, then press Mod+Z. No instrument declares `undo: {}`, so control edits are not undo steps. The repo's lab rule requires every control edit to be undoable through Undo/Redo, Mod+Z and Shift+Mod+Z.
- evidence: read
- severity: low
- size: line
- cause: missing `undo: {}` on instrument
- confidence: likely

## Files read
apps/site/demos/MenuDemo.tsx
apps/site/demos/MermaidKindsDemo.tsx
apps/site/demos/MinimapDemo.module.css
apps/site/demos/MinimapDemo.tsx
apps/site/demos/ModesDemo.module.css
apps/site/demos/ModesDemo.tsx
apps/site/demos/MoveSnapDemo.tsx
apps/site/demos/MultiSelectDemo.tsx
apps/site/demos/PTouchLabelDemo.module.css
apps/site/demos/PTouchLabelDemo.tsx
apps/site/demos/PageGridDemo.module.css
apps/site/demos/PageGridDemo.tsx
apps/site/demos/PaintDemo.module.css
apps/site/demos/PaintDemo.tsx
apps/site/demos/PaintKindsDemo.module.css
apps/site/demos/PaintKindsDemo.tsx
apps/site/demos/PanZoomDemo.tsx
apps/site/demos/ParallaxDemo.tsx
apps/site/demos/PathAnchorEditDemo.tsx
apps/site/demos/PathConstraintsLabDemo.module.css
apps/site/demos/PathConstraintsLabDemo.tsx
apps/site/demos/PathDirectionLabDemo.tsx
apps/site/demos/PathMotionDemo.tsx
apps/site/demos/PathPoseDemo.tsx

<!-- done: 3 findings, files read: 24 -->
