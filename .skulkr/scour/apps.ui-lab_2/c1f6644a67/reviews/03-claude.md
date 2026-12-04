## Changing the anchor count moves the far end anchor onto a different slot, so its radius and weight jump
- where: apps/ui-lab/src/badge/compose/splineAnchors.ts:47 (withAnchorCount)
- scenario: octant mode, defaults (count 5, r4 = 46 at the diagonal). Drag the "Anchors" slider to 6: `withAnchorCount` only rewrites `count` and `s0…s5`, so slot 4 (the old end, r 46) becomes an interior anchor at s = 0.8 and the new end is slot 5, read from `OCTANT_SPLINE_DEFAULTS.r5` (42) or whatever stale value an earlier larger count left there. The diagonal radius drops 46 → 42 and the end's weight changes too; going back 6 → 5 makes slot 4 the end again, so the curve's end radius follows the slider rather than staying put. The end anchor's r/w (slot `count-1`) should be carried to slot `n-1` when the count changes (quadrant mode is spared only because `readAnchors` reads the far end from slot 0).
- evidence: read
- severity: medium
- size: function
- cause: end anchor identified by slot index, not carried on resize
- confidence: likely

## The wheel's leftover partial notch is keyed by anchor index and never expires
- where: apps/ui-lab/src/badge/compose/splineActions.ts:146 (splineEditorActions, weigh)
- scenario: trackpad-scroll over anchor 2 by 60 (no weight change, carry 60). Delete anchor 1 or insert one before it, or simply come back minutes later: the next scroll over whatever now sits at index 2 starts with carry 60, so a 40-unit scroll changes a different anchor's weight by a tenth where it should need 100. The carry should reset when the anchor list changes (or after an idle gap), not only when the index differs.
- evidence: read
- severity: low
- size: line
- cause: carry keyed by index, not reset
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

<!-- done: 2 findings, files read: 15 -->
