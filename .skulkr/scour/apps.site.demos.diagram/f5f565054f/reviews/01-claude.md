## DebugOverlayDemo's snapshot leaves a rasterize failure as an unhandled rejection
- where: apps/site/demos/DebugOverlayDemo.tsx:83 (snapshot)
- scenario: the snapshot button's async handler catches `warmRender`'s failure but not `rasterToPng(renderDebugSnapshot(args))`. When the raster fails (for example, the GL context is lost or the canvas is too large to encode), the promise the click handler returns rejects with nothing to catch it, so the page logs an unhandled rejection and the user sees nothing. It should fail quietly the way the warm step does, or show that it failed.
- evidence: read
- severity: low
- size: line
- cause: uncaught await in an event handler
- confidence: likely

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

<!-- done: 1 findings, files read: 28 -->
