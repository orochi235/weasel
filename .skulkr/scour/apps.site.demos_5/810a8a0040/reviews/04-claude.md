## Lines3dDemo never recovers from a lost WebGL context, so its lines vanish for good
- where: apps/site/demos/Lines3dDemo.tsx:51 (Lines3dDemo, the line-pass effect)
- scenario: the browser drops this canvas's WebGL2 context (the live-context cap is hit as other WebGL demos on the site mount, or a GPU reset happens) → `pass.current` still holds the dead `LinePass`, the loop keeps drawing into a lost context every frame, and on `webglcontextrestored` nothing rebuilds the pass. With no `preventDefault` on `webglcontextlost`, the context is never even offered back. The lines stay blank until the demo remounts. LabLoupeDemo's `ForeignGl` handles this case (it prevents default on loss, stops the loop, and rebuilds on restore), so the site handles one condition two different ways.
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
