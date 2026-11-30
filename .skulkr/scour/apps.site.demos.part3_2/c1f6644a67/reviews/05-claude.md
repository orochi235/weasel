## ParallaxDemo's canvas zoom ignores the demo's zoom range and anchor, so the ground sinks off the x-only stage
- where: apps/site/demos/ParallaxDemo.tsx:180 (ParallaxDemoInner, `viewport={{ pan: { axis: 'x' } }}`)
- scenario: Ctrl/Cmd+wheel (or pinch) over the canvas runs the kit's `viewport.zoom` with its default 0.1–8 clamp about the pointer. Zooming in about a point high on the stage shifts `view.y`; pan is x-only, so the ground cannot be brought back except by "reset view" — exactly the state `zoomTo`'s comment says it avoids by anchoring at `{ x: W/2, y: H }`. Zooming past 3 or below 0.5 also leaves `ZoomControl` showing a value outside its own `min`/`max`. The range and anchor are decided one way for the control and another for the canvas.
- evidence: read
- severity: medium
- fix: apps/site/demos/ParallaxDemo.tsx
- size: line
- cause: canvas zoom not configured with the demo's range/anchor/axis
- confidence: likely

## Both lab demos ship without undo/redo for their config controls
- where: apps/site/demos/PathConstraintsLabDemo.tsx:107 (constraintsInstrument), apps/site/demos/PathDirectionLabDemo.tsx:83 (directionInstrument)
- scenario: changing "C adds", "Length" or "Direction arrows" cannot be stepped back with Undo or Mod+Z; neither instrument declares `undo: {}`, as the repo's lab rule requires.
- evidence: read
- severity: low
- size: line
- cause: missing `undo: {}` on the instrument
- confidence: likely

## MenuDemo hovers rows without a point, so the controller's diagonal submenu aim never engages
- where: apps/site/demos/MenuDemo.tsx:71 (Panels, `onPointerEnter`)
- scenario: open Export, then move the pointer diagonally toward the submenu across "Show grid": `controller.hover(level, index)` gets no point and no panel rects are registered, so `headingIntoChild` is never consulted and the submenu closes as the pointer crosses the next row. The demo says the model owns the submenus, but it drops the model's aim handling.
- evidence: read (packages/menu/src/controller.ts:153-160)
- severity: low
- size: function
- cause: hover called without the pointer point or panel rects
- confidence: likely

## PTouchLabelDemo keeps a preview error on the status line after a later render succeeds
- where: apps/site/demos/PTouchLabelDemo.tsx:71 (render-preview effect)
- scenario: one `renderLabel` rejects (for example, a font not ready yet) → status shows the error; the next edit renders fine, but nothing clears the status, so the stale error stays beside a correct preview.
- evidence: read
- severity: low
- size: line
- cause: success path never resets status
- confidence: sure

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

<!-- done: 4 findings, files read: 24 -->
