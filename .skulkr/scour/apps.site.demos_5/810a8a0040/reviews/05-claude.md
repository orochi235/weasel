## Lines3dDemo never recovers from a lost WebGL2 context, so the demo goes blank for good
- where: apps/site/demos/Lines3dDemo.tsx:50 (Lines3dDemo, the effect building `createLinePass`)
- scenario: the site page mounts several WebGL demos; the browser hits its live-context cap and drops this canvas's context (or the GPU resets). No `webglcontextlost`/`webglcontextrestored` listener exists: the default action isn't prevented, so the context is never restored, and if it were, `pass.current` would still hold the `LinePass` built on the dead context. The loop keeps running and drawing into nothing, and the lines stay invisible until a remount. LabLoupeDemo's `ForeignGl` handles this exact case (preventDefault on lost, rebuild and restart the loop on restored), so two demos on the same site answer the question differently.
- evidence: read
- severity: medium
- fix: apps/site/demos/Lines3dDemo.tsx
- size: function
- cause: no context-loss handling
- confidence: likely

## LoupeDemo's "under the aim point" and "clicked" readouts go stale when "edit through the lens" rebuilds the loupe
- where: apps/site/demos/LoupeDemo.tsx:127 (Demo, the createLoupe effect)
- scenario: aim the loupe so the readout shows a color, then tick "edit through the lens". The effect disposes the loupe and builds a new one with a fresh aim, but `color` and `picked` keep the old loupe's values, so the row reports a color the new lens is not aimed at until the pointer moves again. Only `mode` and `factor` are carried across (through `settings`); the readouts are neither reset nor re-read from the new loupe.
- evidence: read
- severity: low
- fix: apps/site/demos/LoupeDemo.tsx
- size: line
- cause: readout state outlives the loupe it came from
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

<!-- done: 2 findings, files read: 23 -->
