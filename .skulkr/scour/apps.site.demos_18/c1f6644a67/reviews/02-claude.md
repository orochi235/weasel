## Flick-to-grid clamps the snap target off the grid at the right edge
- where: apps/site/demos/animation/FlickSnapPanel.tsx:20 (nearestGridCell)
- scenario: flick the block toward the right edge so `live.x` ≥ 570. `round` gives 600, then the clamp to `area.width - FLICK_BLOCK` = 600 − 40 = 560 sets x = 560, which is not a multiple of FLICK_GRID (60). The block comes to rest 20 px past the 540 grid line instead of on a cell, which breaks the demo's "snap to the nearest grid cell" promise. (y works by coincidence: 160 − 40 = 120 is a multiple of 60.) The fix is to clamp to the largest grid multiple ≤ `area - FLICK_BLOCK`, i.e. `floor((area - block) / grid) * grid`.
- evidence: read
- severity: medium
- fix: apps/site/demos/animation/FlickSnapPanel.tsx
- size: line
- cause: clamp bound not grid-aligned
- confidence: sure

## The closed-loop preset says its curves close "via a straight return", but nothing draws one
- where: apps/site/demos/curveLab/presets.ts:49 (CURVE_PRESETS 'closed-loop')
- scenario: pick "Closed loop (heart-ish)". The preset closes the curve only by repeating the first anchor (200, 80) as the last one, and `curveScene.setAnchors` passes the anchors to `rep.toPath` unchanged. So each representation closes with its own spline segment from (60, 160) back to (200, 80), curved for bezierCubic and spiro, and with no straight closing segment. The description tells the user to expect something the panels don't show.
- evidence: read
- severity: low
- fix: apps/site/demos/curveLab/presets.ts
- size: line
- cause: description out of step with the data
- confidence: likely

## Files read
apps/site/demos/ViewportDemo.tsx
apps/site/demos/WhiteboardDemo.tsx
apps/site/demos/animation/AnimatorWatch.tsx
apps/site/demos/animation/FlickSnapPanel.tsx
apps/site/demos/animation/cardEffects.ts
apps/site/demos/curveLab/ReadoutHud.tsx
apps/site/demos/curveLab/RepresentationPanel.tsx
apps/site/demos/curveLab/curveScene.ts
apps/site/demos/curveLab/overlays.ts
apps/site/demos/curveLab/presets.ts
apps/site/demos/customShaderPrograms.ts
apps/site/demos/diagram/shared.ts
apps/site/demos/ditherDemoExport.ts
apps/site/demos/ditherDemoScene.ts
apps/site/demos/effectChartPictures.ts

<!-- done: 2 findings, files read: 15 -->
