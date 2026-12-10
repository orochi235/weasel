## DebugOverlayDemo's snapshot leaves a failed raster as an unhandled rejection
- where: apps/site/demos/DebugOverlayDemo.tsx:89 (snapshot)
- scenario: the user presses "snapshot" and `renderDebugSnapshot` throws or `rasterToPng` rejects (for example, the canvas can't be encoded or a GL context is lost). `warmRender` has a `.catch`, but the second await doesn't, so the async click handler's promise rejects with nothing to handle it. The user gets no feedback, and the console logs an unhandled rejection. It should catch the failure the same way the warm-up does.
- evidence: read
- severity: low
- size: line
- cause: missing catch on the second await
- confidence: likely

## CompoundPathsDemo names and draws a trademarked mascot on the public site
- where: apps/site/demos/CompoundPathsDemo.tsx:68 (hamburglar), 128 (INITIAL), 214 (story)
- scenario: the published site's compound-paths demo includes a shape with the id `hamburglar` (a hat and a cape), and its story is built around McDonald's Hamburglar character. Anyone loading the demo sees a third party's trademarked character used in the project's own material. It should be an original character: rename the shape and its story line, and keep the same hat-and-cape geometry, which is what shows the disjoint subpaths.
- evidence: read
- severity: low
- size: function
- cause: borrowed third-party character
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
