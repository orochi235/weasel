## Flick snap clamps the block to an off-grid x at the right edge
- where: apps/site/demos/animation/FlickSnapPanel.tsx:21 (nearestGridCell)
- scenario: flick the block toward the right edge of the 600×160 canvas. `round(p.x)` gives 600, which clamps to `area.width - FLICK_BLOCK` = 560. 560 is not a multiple of the 60-unit grid, so the block lands 20 units off the grid lines the demo draws, though the demo promises "the nearest grid cell". It should clamp to the last grid cell that fits, `Math.floor((area.width - FLICK_BLOCK) / FLICK_GRID) * FLICK_GRID` (540). The y axis works only because 160 − 40 = 120 happens to be a multiple of 60. A resized canvas (`onResize`) breaks y the same way.
- evidence: read
- severity: medium
- fix: apps/site/demos/animation/FlickSnapPanel.tsx
- size: line
- cause: clamp bound not snapped to the grid
- confidence: sure

## Curve readout's max |κ| and rms κ leave out the curve's first point
- where: apps/site/demos/curveLab/ReadoutHud.tsx:28 (computeStats)
- scenario: the sampling loop runs `i = 1..SAMPLES` and reads curvature only at `t = i / SAMPLES`, so curvature at `t = 0` never counts. Its first point goes to `prev` for arc length only. A curve whose curvature peaks at its start, as a spiro or NURBS end often does, reports a max |κ| below its real peak. The rms is skewed toward the end, because `t = 1` is sampled and `t = 0` is not. The inflections overlay in overlays.ts samples `0..SAMPLES` inclusive, so the two views measure the same curve on different sample sets. It should include the `t = 0` curvature and divide by `SAMPLES + 1`.
- evidence: read
- severity: low
- size: function
- cause: off-by-one sample range
- confidence: sure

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
