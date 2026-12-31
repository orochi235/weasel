## Annulus inset falls short of its screen-pixel distance between axes
- where: packages/core/src/affordances/composeAffordanceLayer.ts:230 (paintRegion)
- scenario: Paint a ring with screen semiaxes 100 and 20 and insetPx 10, with a cutout small enough to leave its diagonal intact. The painted semiaxes become 90 and 10. Along a 45-degree screen normal the distance between the two supporting lines is about 8.1 pixels. The documented inset pulls the outer edge in by 10 screen pixels. This affects ordinary elongated rotation bands.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/annulusPaint.ts
- size: function
- cause: shrinking ellipse semiaxes instead of offsetting the screen-space boundary
- confidence: sure

## Custom outline paint gets the bounds of the transformed local box
- where: packages/core/src/affordances/composeAffordanceLayer.ts:272 (worldOf)
- scenario: Give an outline region a diagonal path from (0, 0) to (100, 100) and a target rotated by 45 degrees at unit scale. The line becomes vertical, but a custom draw callback receives a world width of about 141 because the code transforms all four corners of the local bounding box. A callback drawing the documented world-axis box around the outline gets a wide rectangle instead of bounds of the transformed line.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/composeAffordanceLayer.ts
- size: line
- cause: bounding the outline before applying the target frame
- confidence: sure

## Quadratic path controls are hit at the wrong coordinates
- where: packages/core/src/affordances/pathAnchors.ts:167 (createPathAnchorAffordances, controls.regions)
- scenario: Edit M0 0 Q60 90 120 0 at unit zoom. The overlay and drag action decode the quadratic through pathToAnchors, so the visible control dots sit at (40, 60) and (80, 60). The hit regions use enumerateAnchors and both sit at (60, 90), over 36 pixels away from either dot. Pressing a visible dot misses its control, and pressing the invisible shared square takes the later control.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/actions/edit-anchors/geometry.ts
- size: function
- cause: hit testing uses the raw quadratic control while paint and drag elevate to cubic
- confidence: sure

## An overlapping control steals presses on the anchor painted above it
- where: packages/core/src/affordances/pathAnchors.ts:207 (createPathAnchorAffordances)
- scenario: Edit M0 0 C4 0 80 30 100 30 at unit zoom. The overlay paints the outgoing control first and then the start anchor above it. At (0, 0) the visible anchor is centered under the pointer, but the 8-pixel control square also contains the point. The separate topmost controls affordance wins before the walk considers the anchor, so a drag there moves the tangent instead of the visible anchor.
- evidence: read
- severity: medium
- fix: packages/core/src/affordances/pathAnchors.ts
- size: function
- cause: hit priority assumes controls paint above anchors
- confidence: sure

## A visible fillet widget loses its hit when a custom selection layer is hidden
- where: packages/core/src/affordances/hitAffordanceRegions.ts:93 (regionShown)
- scenario: Use a custom selectionOverlay and the standard pathEditingOverlay, then hide the custom selection layer by id in one view. Keep path-edit.anchors and path-edit.fillets visible. The path editing overlay still paints the fillet widget. The hit walk passes the widget's secondary id path-edit.fillets to the same predicate that chooses the owning overlay. buildAffordanceAt treats every id except path-edit.anchors as selection chrome, so the hidden selection carrier suppresses this widget's hit. The path editing carrier itself is still visible.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts
- size: function
- cause: owning layer and secondary chrome visibility share an id-only predicate
- confidence: sure

## Files read

packages/core/src/WeaselProvider.tsx
packages/core/src/affordances/annulusPaint.ts
packages/core/src/affordances/composeAffordanceLayer.ts
packages/core/src/affordances/hitAffordanceRegions.ts
packages/core/src/affordances/index.ts
packages/core/src/affordances/pathAnchors.ts
packages/core/src/affordances/types.ts
packages/core/src/icons.gen.ts

<!-- done: 5 findings, files read: 8 -->
