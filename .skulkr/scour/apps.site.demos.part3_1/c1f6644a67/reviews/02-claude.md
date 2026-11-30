## A horizontal-only wheel over the loupe-model stage shrinks the factor
- where: apps/site/demos/LoupeModelDemo.tsx:95 (LoupeStage, onWheel)
- scenario: a trackpad swipe sideways over the stage fires `wheel` events with `deltaY === 0` and nonzero `deltaX`. `e.deltaY < 0 ? 1.25 : 0.8` reads 0 as "zoom out", so every such event multiplies the factor by 0.8 and drives it to `minFactor`; `preventDefault()` also swallows the page's horizontal scroll. Expected: an event with `deltaY === 0` leaves the factor alone and is not prevented.
- evidence: read
- severity: medium
- fix: apps/site/demos/LoupeModelDemo.tsx
- size: line
- cause: zero delta treated as negative direction
- confidence: sure

## Foreign WebGL view never recovers from a lost context
- where: apps/site/demos/LabLoupeDemo.tsx:173 (ForeignGl, GL setup effect)
- scenario: the site mounts many WebGL demos, and browsers cap live contexts (about 16 in Chromium), so the oldest is lost. ForeignGl doesn't listen for `webglcontextlost`/`webglcontextrestored`. Its effect ran once with `[]` deps, so the program and buffer stay dead handles, the loop keeps calling `drawArrays` and `source.capture()` on a lost context, and both the canvas and the lens show blank until a remount. Expected: rebuild the program on restore, or at least stop the loop while the context is lost.
- evidence: read
- severity: low
- fix: apps/site/demos/LabLoupeDemo.tsx
- size: function
- cause: no context-loss handling
- confidence: likely

## Files read
apps/site/demos/KeymapDemo.module.css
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

<!-- done: 2 findings, files read: 24 -->
