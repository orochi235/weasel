# Findings: apps.site.demos.part3_1

## Lines3dDemo never rebuilds its line pass after a lost WebGL context, so the lines vanish for good
- where: apps/site/demos/Lines3dDemo.tsx:50 (Lines3dDemo, the webgl2 effect)
- scenario: the site page mounts several GL demos, and the browser drops the oldest live context once it passes its cap (LabLoupeDemo.tsx:186 handles exactly this case). Lines3dDemo listens for neither `webglcontextlost` nor `webglcontextrestored`. After a loss, the loop keeps drawing through a `LinePass` whose buffers and programs belong to the dead context. When the context comes back, nothing calls `createLinePass` again, so the overlay stays blank until a remount. The fix: on `webglcontextlost`, `preventDefault` and drop the pass; on `webglcontextrestored`, rebuild it and request the loop, as ForeignGl does.
- evidence: read
- severity: low
- fix: apps/site/demos/Lines3dDemo.tsx
- size: function
- cause: no context-loss handling, unlike the sibling demo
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
