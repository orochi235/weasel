## ReadoutHud's "segments" counts NURBS flatten samples, not curve segments
- where: apps/site/demos/curveLab/ReadoutHud.tsx:39 (computeStats)
- scenario: any preset in the NURBS panel → `nurbs.toPath` (packages/geom/src/curves/nurbs.ts:103) emits one `M` and then `FLATTEN_SAMPLES` line commands. `computeStats` counts every non-M/non-Z command, so for 3 anchors the NURBS readout shows "segments" as the flatten sample count, while the Bezier panels beside it show 2. The row is meant to compare the representations, so the NURBS figure is wrong. It should come from the representation's segment structure (e.g. `anchors.length - 1` for an open curve), not from the derived path's command count. RepresentationPanel's own comment says NURBS flattens to a polyline.
- evidence: read
- severity: low
- fix: apps/site/demos/curveLab/ReadoutHud.tsx
- size: line
- cause: segment count derived from flattened path commands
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

<!-- done: 1 findings, files read: 15 -->
