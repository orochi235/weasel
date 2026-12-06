## The valleyR sweep's top cell is labeled 45 but drawn at 42, the same curve as the cell before it
- where: apps/ui-lab/src/badge/octants/OctantsInstrument.tsx:34 (SWEEPS)
- scenario: open "Quatrefoil octants" at the panel defaults (spikeR 50, lobeR 42). The valleyR row draws cells for 5, 15, 25, 35 and 45. `quatrefoilRadius` clamps valleyR to `min(spikeR, lobeR)` = 42 (packages/ui/src/components/Badge/bases/Quatrefoil.tsx:89), so the cell captioned "valleyR = 45" draws valleyR 42. It shows a value the base never draws, and the lobe's whole height collapses into the valley. The cell should show a value the base actually draws, or the sweep should stop at the clamp.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/octants/OctantsInstrument.tsx
- size: line
- cause: sweep values not held inside the base's clamp
- confidence: sure

## Alt-click with no room to insert still writes the curve, and the editor claims the click
- where: apps/ui-lab/src/badge/compose/splineActions.ts:110 (insert.run)
- scenario: Alt-click between two anchors less than 0.02 apart along the curve, or on a curve at its 12-anchor maximum when the enabled check is stale. `withInsertedAnchor` returns `params` unchanged, but `run` has already called `input.current.insert`, so SplineRow's `write` calls `setConfig` with a copy of the same slots, which can record an empty step in the lab's undo history. `run` returns `undefined` rather than `'pass'`. It should check whether the insert has room (the same gap test) and pass when there is none.
- evidence: read (SplineRow.tsx:50 → labSource.ts:164 `write` calls `setConfig` unconditionally); whether labkit's history keeps an identical value as a step is inferred
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineActions.ts, apps/ui-lab/src/badge/compose/splineAnchors.ts
- size: function
- cause: no-op edit not detected before writing
- confidence: likely

## The octants page's rotation and samples controls change nothing it draws
- where: apps/ui-lab/src/badge/octants/OctantsInstrument.tsx:12 (config)
- scenario: the panel is `f.schema(QUATREFOIL_PARAMS)`, which includes `rotation` and `samples`. `OctantPlot` samples its own `STEPS` and draws the unrotated profile, so moving either slider redraws nothing. The intro text says "every other param is as the panel sets it". Each drag still records an undo step that changes nothing.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/octants/OctantsInstrument.tsx
- size: line
- cause: panel schema wider than the plot reads
- confidence: sure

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
