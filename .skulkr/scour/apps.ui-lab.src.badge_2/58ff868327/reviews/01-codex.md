## Growing the spline duplicates the previous endpoint as an interior anchor
- where: apps/ui-lab/src/badge/compose/splineAnchors.ts:75 (withAnchorCount)
- scenario: With the default five anchors, grow the count to six. The old endpoint radius 46 is copied to slot 5, but also remains in slot 4, the new interior anchor at s = 0.8. Slot 5's previously inactive radius 42 is lost. Growing by one should add an interior anchor while retaining one copy of the old endpoint.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: endpoint copied without moving the newly active slot into the interior
- confidence: sure

## Shift-drag can freeze an interior anchor on a collapsed curve
- where: apps/ui-lab/src/badge/compose/splineGeometry.ts:130 (normalAxisAt)
- scenario: In the default five-anchor octant B-spline, move the first four radii to zero and leave the last radius positive. Shift-drag the dot at the origin. Hit testing selects the last of the coincident dots, which is an interior anchor. The initial B-spline samples all have radius zero, so the sampled tangent vanishes and projection returns the origin for every pointer position. The edit needs a usable direction when the sampled tangent vanishes.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero tangent normalized to a zero projection axis
- confidence: sure

## Dragging past the center can increase the anchor radius again
- where: apps/ui-lab/src/badge/compose/splineGeometry.ts:70 (pointToPolar)
- scenario: Drag an interior dot inward and continue down past the center to (0, 8). The angle clamps toward the cardinal ray, but the radius grows back to 8, making the dot move outward on the opposite side of the center from the pointer. A point on that side of the sector should project to the origin.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: angle clamping keeps the radius of the original out-of-sector point
- confidence: sure

## Reversing a partial trackpad scroll can step the weight in the opposite direction
- where: apps/ui-lab/src/badge/compose/splineGeometry.ts:149 (wheelWeight)
- scenario: Over one anchor, accumulate +85 px with small trackpad events, then reverse by 48 px within the same scroll. The net travel is still +37 px, but the event-size fallback applies an upward weight step and clears the accumulated travel. The reverse motion should cancel part of the existing accumulation.
- evidence: read
- severity: low
- fix:
- size: function
- cause: per-event notch fallback ignores the sign of accumulated travel
- confidence: sure

## Shape controls offer long ranges that drawing silently clamps
- where: apps/ui-lab/src/badge/shapeParams.ts:13 (SHAPE_PARAMS)
- scenario: On the default hexagon, adjust tip truncation from 25 to 49. The panel changes and the export records 49, but Hexagon clamps every value in that span to 25. The default house similarly accepts peak heights from 32 to 60 while drawing all of them at 32, and a perforated badge with radius 8 draws pitch 16 for every pitch from 6 to 16. The controls should expose the effective bounds for the current related values.
- evidence: read
- severity: low
- fix: apps/ui-lab/src/badge/shapes/shapesConfig.ts
- size: design
- cause: static slider ranges omit constraints between parameters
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

<!-- done: 5 findings, files read: 13 -->
