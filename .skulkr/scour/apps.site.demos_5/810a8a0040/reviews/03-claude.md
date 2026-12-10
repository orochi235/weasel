## Lines3dDemo never recovers from a lost WebGL context, so the lines stay blank until a remount
- where: apps/site/demos/Lines3dDemo.tsx:48 (Lines3dDemo, context effect)
- scenario: the browser drops the demo's `webgl2` context. Browsers cap live contexts and drop the oldest, and a site page with several GL demos can reach that cap. `pass.current` still holds the `LinePass` built on the dead context. The loop keeps running and calls `draw` on dead resources every frame, which draws nothing. Nothing listens for `webglcontextrestored`, so the pass is never rebuilt and the overlay stays empty for as long as the demo is mounted. Expected: what `LabLoupeDemo.tsx`'s `ForeignGl` does for the same case: on `webglcontextlost`, `preventDefault`, drop the pass and stop the loop; on `webglcontextrestored`, rebuild with `createLinePass` and restart the loop. That leaves two demos answering the same question two different ways.
- evidence: read
- severity: low
- fix: apps/site/demos/Lines3dDemo.tsx
- size: function
- cause: no context-loss/restore handling
- confidence: likely

## Files read
apps/site/demos/KeymapDemo.tsx
apps/site/demos/KitSettingsDemo.module.css
apps/site/demos/KitSettingsDemo.tsx
apps/site/demos/KneadLabDemo.tsx
apps/site/demos/LabLoupeDemo.tsx
apps/site/demos/LassoDemo.module.css
apps/site/demos/LassoDemo.tsx
apps/site/demos/LayerListDemo.module.css
apps/site/demos/LayerListDemo.tsx
apps/site/demos/LayeredCurveDemo.module.css
apps/site/demos/LayeredCurveDemo.tsx
apps/site/demos/LayoutDemo.module.css
apps/site/demos/LayoutDemo.tsx
apps/site/demos/LevelOfDetailDemo.tsx
apps/site/demos/Lines3dDemo.module.css
apps/site/demos/Lines3dDemo.tsx
apps/site/demos/LoupeDemo.module.css
apps/site/demos/LoupeDemo.tsx
apps/site/demos/LoupeModelDemo.module.css
apps/site/demos/LoupeModelDemo.tsx
apps/site/demos/MeasureLabDemo.module.css
apps/site/demos/MeasureLabDemo.tsx
apps/site/demos/MenuDemo.module.css

<!-- done: 1 findings, files read: 23 -->
