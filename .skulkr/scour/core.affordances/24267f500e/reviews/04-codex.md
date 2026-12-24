## Outline regions always outrank overlapping point regions
- where: packages/core/src/affordances/hitAffordanceRegions.ts:99 (regionDistance2)
- scenario: Return an outline and a square handle from one affordance. A press one pixel off the handle center and seven pixels from the outline hits both, but the outline scores zero and wins over the nearer handle.
- evidence: read
- severity: medium
- size: function
- cause: constant outline distance
- confidence: sure

## A round rotation band can have no grab area outside a selection corner
- where: packages/core/src/affordances/hitAffordanceRegions.ts:208 (annulusSemiAxes)
- scenario: At unit scale, use a 100 × 100 inner square centered on a circle with radius 55 and minBandPx 8. The clamped radius is 58, short of the corner at about 71 pixels from center. Moving outward diagonally from that corner never hits the band, despite the minimum thickness requested outside the rect.
- evidence: read
- severity: medium
- size: function
- cause: independent axial floor excludes diagonal reach
- confidence: sure

## Shape and paint combinations can silently produce invisible hit regions
- where: packages/core/src/affordances/types.ts:116 (AffordanceRegion)
- scenario: A custom affordance switches its handle from point geometry to rect geometry while retaining its square paint. The resulting declaration typechecks, and the rect takes presses while paintRegion skips the visual. The type should reject incompatible shape and paint combinations.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: independent shape and paint unions
- confidence: sure

## Composed layers drop the winning region's routing kind
- where: packages/core/src/affordances/composeAffordanceLayer.ts:91 (composeAffordanceLayer)
- scenario: Compose regions declaring distinct hitKind values into a registered layer, with bindings matching those values. The wrapper forwards the cursor, claim, and scratch but omits LayerHit.kind, so layerAffordance sends both presses as layer:<id>. The same regions passed to buildAffordanceAt dispatch under their declared kinds.
- evidence: read
- severity: medium
- size: line
- cause: routing discriminator omitted from result
- confidence: sure

## Debug hitboxes show crowded fillet widgets that cannot be pressed
- where: packages/core/src/affordances/pathAnchors.ts:235 (extensionParts)
- scenario: Compose the path-anchor affordances with the fillet extension and enable hitbox debugging. Zoom out until two fillet widgets are within two hit radii. The extension omits both from its marks and from regionsAt, but the debug draw reads regions without scale, so it still depicts both hitboxes.
- evidence: read
- severity: low
- fix: packages/core/src/affordances/types.ts, packages/core/src/affordances/composeAffordanceLayer.ts
- size: design
- cause: draw and debug region enumeration lacks view
- confidence: sure

## The annulus stroke breaks at every ellipse-to-cutout junction
- where: packages/core/src/affordances/annulusPaint.ts:54 (annulusCommands)
- scenario: Stroke a ring with a rectangular cutout crossing the perimeter, for example a cutout from the ellipse center extending beyond its right and bottom edges. The ellipse arc and the two cut edges should make one closed stroked contour. They are emitted as separate open runs, so the junctions use end caps instead of stroke joins and a dashed stroke restarts at the cutout. The ellipse runs also intersect the sampled polygon while the cut edges end at the analytic ellipse.
- evidence: read
- severity: low
- size: design
- cause: independently clipped open contours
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

<!-- done: 6 findings, files read: 8 -->
