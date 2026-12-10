## DebugOverlayDemo hard-codes the canvas background the snapshot composites over, a second copy of `.ckd-canvas`'s CSS
- where: apps/site/demos/DebugOverlayDemo.tsx:72 (snapshotArgs)
- scenario: `.ckd-canvas { background: #6a6a6a }` in apps/site/canvas-kit-demo.css:296 is the color the live GL canvas composites over. The snapshot repeats it as a literal `'#6a6a6a'`. If the stylesheet's color changes (a theme pass, a token), the PNG gets a background the canvas on screen no longer shows. It should read the canvas element's computed background, or both should take one shared constant.
- evidence: read
- severity: low
- fix: apps/site/demos/DebugOverlayDemo.tsx, apps/site/canvas-kit-demo.css
- size: line
- cause: one color defined in two places
- confidence: sure

## DiagramDropDemo states each refusal rule twice, once for palette drops and once for reparenting
- where: apps/site/demos/DiagramDropDemo.tsx:61 (canReparent), apps/site/demos/DiagramDropDemo.tsx:70 (canDropItem)
- scenario: "the shelf is locked" and "notes stay out of the row" are written once in `canReparent` (for nodes dragged on the canvas) and again in `canDropItem` (for items dropped from the palette), each with its own copy of the refuse string. Edit one and not the other, say to unlock the shelf, and a palette drop is still refused where a canvas drag is allowed, or the other way round. Both should call one predicate on (kind, container).
- evidence: read
- severity: low
- size: function
- cause: one rule duplicated across two callbacks
- confidence: sure

## Files read
apps/site/demos/ClockDemo.module.css
apps/site/demos/ClockDemo.tsx
apps/site/demos/ClothWarpLabDemo.tsx
apps/site/demos/ColorMatrixDemo.module.css
apps/site/demos/ColorMatrixDemo.tsx
apps/site/demos/CompoundPathsDemo.module.css
apps/site/demos/CompoundPathsDemo.tsx
apps/site/demos/ContextMenuDemo.tsx
apps/site/demos/CursorDemo.module.css
apps/site/demos/CursorDemo.tsx
apps/site/demos/CurvatureCombLabDemo.tsx
apps/site/demos/CurveLabDemo.tsx
apps/site/demos/CustomShaderDemo.module.css
apps/site/demos/CustomShaderDemo.tsx
apps/site/demos/D3SortableDemo.tsx
apps/site/demos/DebugOverlayDemo.tsx
apps/site/demos/DemoStage.tsx
apps/site/demos/DevtoolsDemo.module.css
apps/site/demos/DevtoolsDemo.tsx
apps/site/demos/DiagramClustersDemo.tsx
apps/site/demos/DiagramDataDemo.tsx
apps/site/demos/DiagramDrawOnDemo.tsx
apps/site/demos/DiagramDropDemo.module.css
apps/site/demos/DiagramDropDemo.tsx
apps/site/demos/DiagramEdgesDemo.tsx
apps/site/demos/DiagramElkDemo.tsx
apps/site/demos/DiagramLayoutDemo.tsx
apps/site/demos/DiagramLiveDemo.tsx

<!-- done: 2 findings, files read: 28 -->
