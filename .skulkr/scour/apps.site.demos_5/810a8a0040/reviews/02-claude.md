## Lines3dDemo never recovers from a lost WebGL context: its line pass stays dead after restore
- where: apps/site/demos/Lines3dDemo.tsx:51 (Lines3dDemo, the `webgl2` effect)
- scenario: the site page mounts many GL demos; the browser caps live contexts and drops the oldest (LabLoupeDemo.tsx:205 handles exactly this). When this demo's context is the one dropped, nothing listens for `webglcontextlost`/`webglcontextrestored`: the loop keeps issuing draws on the lost context every frame, and after `webglcontextrestored` the `LinePass` (programs and buffers made by `createLinePass` on the old context) is never rebuilt, so the helix, zigzag and grid never draw again until a remount. Should handle loss like `ForeignGl` does: `preventDefault` on loss, drop `pass.current`, rebuild `createLinePass(gl)` on restore and request the loop.
- evidence: read
- severity: medium
- fix: apps/site/demos/Lines3dDemo.tsx
- size: function
- cause: no context-loss handling
- confidence: likely

## LayeredCurveDemo's header says the seam is kept in each layer's `onChange`; the layers use `onInput`
- where: apps/site/demos/LayeredCurveDemo.tsx:15 (module doc comment)
- scenario: a reader copying the demo wires C0 sync in `onChange` as the doc says; the code (lines 168, 172, 174) does it in `onInput`, which fires during the drag. Wired on `onChange` (commit), the neighbor curve's seam anchor would lag the drag and jump on release. The comment should name `onInput`.
- evidence: read
- severity: low
- size: line
- cause: stale doc comment
- confidence: sure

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

<!-- done: 2 findings, files read: 23 -->
