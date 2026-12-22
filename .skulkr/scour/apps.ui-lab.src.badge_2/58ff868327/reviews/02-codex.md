## Coalesced Firefox wheel notches change anchor weight by too little
- where: apps/ui-lab/src/badge/compose/splineGeometry.ts:145 (wheelWeight)
- scenario: A Firefox wheel event containing two three-line notches arrives as 96 pixels. At weight 1, the function returns 0.9 and clears carry, although the same two notches delivered separately produce 0.8.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/compose/splineActions.ts
- size: design
- cause: browser-independent pixel threshold discards line-mode notch count
- confidence: sure

## Reducing and restoring the anchor count overwrites an interior radius and weight
- where: apps/ui-lab/src/badge/compose/splineAnchors.ts:68 (withAnchorCount)
- scenario: Edit the middle anchor of a five-anchor octant, commit a reduction to three anchors, then increase to five. Moving the old endpoint into slot 2 overwrites the edited middle anchor, so it comes back with the endpoint radius and weight while the other dormant interior slot values are retained.
- evidence: read
- severity: low
- fix:
- size: design
- cause: parked interior values share storage with the moved endpoint
- confidence: sure

## The Puffs width slider offers two steps the effect ignores
- where: apps/ui-lab/src/badge/effectParams.ts:18 (EFFECT_PARAMS.puffs)
- scenario: Set bump width to 6, then 5 or 4. Puffs uses a minimum effective width of 6 for its bump count, so the preview stays at 6 while the panel and exported params report the lower value.
- evidence: read
- severity: low
- fix:
- size: line
- cause: slider minimum disagrees with renderer minimum
- confidence: sure

## Spacing sliders accept values that the selected radius makes ineffective
- where: apps/ui-lab/src/badge/effectParams.ts:24 (EFFECT_PARAMS)
- scenario: With default Bites radius 3, the spacing slider can reach 2 while the effect uses at least 6.5. Scallops similarly allows 4 at radius 4 but uses at least 8.5, and Perforations allows 2 at radius 3 but uses at least 6. The Perforated shape at its default radius 3.5 allows pitch 6 but uses 7. Editing within these intervals changes the reported parameter without changing the rendered spacing.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/shapeParams.ts
- size: design
- cause: fixed slider ranges ignore radius-dependent spacing floors
- confidence: sure

## The Shapes panel reports contour dimensions the preview silently clamps
- where: apps/ui-lab/src/badge/shapeParams.ts:13 (SHAPE_PARAMS)
- scenario: Set House eaveY to 20 and peakHeight to 40. The preview draws a peak height of 20 while the panel and copied defaults say 40. Hexagon truncation above tipHeight, Shield shoulderY above pointDepth minus 5, and Coffin shoulderX or footX less than one unit past the preceding point have the same mismatch. The controls should expose the current effective limits or show the clamped values.
- evidence: read
- severity: low
- fix:
- size: design
- cause: independent ranges for coupled dimensions
- confidence: sure

## Radius sweeps also change the effective valley radius without saying so
- where: apps/ui-lab/src/badge/octants/OctantsInstrument.tsx:42 (SWEEPS)
- scenario: At the default valleyR of 25, the spikeR sweep includes a 15 cell. quatrefoilRadius also lowers that cell's valley to 15. The row says every other parameter stays as set in the panel, and the valleyR sweep already accounts for the same renderer clamp. The radius sweeps should indicate the effective valley change or limit the swept values to preserve the panel valley.
- evidence: read
- severity: low
- fix:
- size: function
- cause: renderer couples valley radius to both swept tip radii
- confidence: sure

## Copy changed params silently fails when clipboard access is denied
- where: apps/ui-lab/src/badge/shapes/ShapesInstrument.tsx:54 (Gallery)
- scenario: Change a shape parameter and click Copy changed params in a browser that denies clipboard writes. copyText resolves to false, but the gallery shows the same textarea as on success and gives no indication that the clipboard still contains its previous content.
- evidence: read
- severity: low
- fix:
- size: function
- cause: clipboard result is discarded
- confidence: sure

## Files read

apps/ui-lab/src/badge/compose/splineAnchors.ts
apps/ui-lab/src/badge/compose/splineGeometry.ts
apps/ui-lab/src/badge/compose/splineInput.ts
apps/ui-lab/src/badge/compose/splineKeys.ts
apps/ui-lab/src/badge/effectParams.ts
apps/ui-lab/src/badge/effects.ts
apps/ui-lab/src/badge/octants/Octants.module.css
apps/ui-lab/src/badge/octants/OctantsInstrument.tsx
apps/ui-lab/src/badge/params.ts
apps/ui-lab/src/badge/shapeParams.ts
apps/ui-lab/src/badge/shapes/Shapes.module.css
apps/ui-lab/src/badge/shapes/ShapesInstrument.tsx
apps/ui-lab/src/badge/shapes/shapesConfig.ts

<!-- done: 7 findings, files read: 13 -->
