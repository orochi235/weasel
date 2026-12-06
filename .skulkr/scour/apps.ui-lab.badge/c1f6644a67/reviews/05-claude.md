## The octants page's `rotation` and `samples` controls change nothing it draws
- where: apps/ui-lab/src/badge/octants/OctantsInstrument.tsx:12 (config), :46 (OctantPlot)
- scenario: The page's config is the whole of `QUATREFOIL_PARAMS`, so the panel shows an "Advanced" heading with `rotation` and `samples` sliders. `OctantPlot` always samples `STEPS` (96) points from θ = 0 to π/4 and never reads `rotation` or `samples`. Dragging either slider redraws every sweep unchanged, and the intro text says "every other param is as the panel sets it". The page should leave those two params off its schema, or the plot should use them.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/octants/OctantsInstrument.tsx
- size: line
- cause: shared param table carries params the plot ignores
- confidence: sure

## The spline editor's curve has coarse facets near the diagonal in octant mode
- where: apps/ui-lab/src/badge/compose/splineGeometry.ts:44 (sampleCurve)
- scenario: `sampleCurve` takes evenly spaced steps in s, but in octant mode θ = asin(s)/2, so the steps bunch up near the cardinal axis and spread out near the diagonal. The last step, from s = 191/192 to s = 1, spans about 0.051 rad (≈2.9°): at the default end radius of 46, that is one straight chord about 2.3 units long. The base draws the outline with even steps in θ (`splineVertices`), so near the far end the editor's polyline cuts across the curve the badge actually draws. Shift-drag reads its normal from these same samples (`normalAxisAt`), so an anchor near s = 1 slides along a normal taken from that long chord. Sampling evenly in θ and converting with `thetaToS` fixes both.
- evidence: read (worked the step size out by hand)
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineGeometry.ts
- size: function
- cause: uniform sampling in s, not θ
- confidence: sure

## The "Copy changed params" snippet can't be pasted where its header says
- where: apps/ui-lab/src/badge/shapes/shapesConfig.ts:42 (shapeParamsSnippet)
- scenario: Change a hexagon's `tipHeight` to 30 and press "Copy changed params". The copied text is `// New defaults for SHAPE_PARAMS:` followed by `hexagon: { tipHeight: 30, }`. Two problems:
  - `SHAPE_PARAMS` holds field builders (`tipHeight: num(25, 0, 49, 1)`), so pasting plain numbers over them breaks the panel's schema.
  - `paramParity.test.ts` pins each lab default to the default the shape itself draws with (the shape's `DEFAULTS` in packages/ui). A new default changed only in `SHAPE_PARAMS` fails that test.

  The header and docstring should name the shape's `DEFAULTS` (or say to change each `num` default as well), or the snippet should print the edits in that form.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/shapes/shapesConfig.ts
- size: line
- cause: snippet header names the wrong target
- confidence: likely

## Files read
apps/ui-lab/src/badge/compose/splineActions.ts
apps/ui-lab/src/badge/compose/splineAnchors.ts
apps/ui-lab/src/badge/compose/splineGeometry.ts
apps/ui-lab/src/badge/effectParams.ts
apps/ui-lab/src/badge/effects.ts
apps/ui-lab/src/badge/octants/Octants.module.css
apps/ui-lab/src/badge/octants/OctantsInstrument.tsx
apps/ui-lab/src/badge/params.ts
apps/ui-lab/src/badge/shapeParams.ts
apps/ui-lab/src/badge/shapes/Shapes.module.css
apps/ui-lab/src/badge/shapes/ShapesInstrument.tsx
apps/ui-lab/src/badge/shapes/shapesConfig.ts
apps/ui-lab/src/labTestSetup.ts
apps/ui-lab/src/main.tsx
apps/ui-lab/vite.config.ts

<!-- done: 3 findings, files read: 15 -->
