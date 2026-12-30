## A stroked annulus draws a seam along a zero-width cutout that spans the ellipse

- where: packages/core/src/affordances/annulusPaint.ts:91 (ringContours)
- scenario: Use the public annulus paint for a stroked oval centered at (0, 0) with radii (40, 30) and a cutout from (0, -50) to (0, 50), as when chrome is laid out around a vertical guide. Each half of the ellipse closes along the cutout line, adding a stroke down the middle of a fill that has no gap. An empty-area cutout should produce only the outer stroke, as it already does when both cutout dimensions are zero.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero-area cutout processed as a contour boundary
- confidence: sure

## Custom outline paint receives inflated world bounds for rotated paths

- where: packages/core/src/affordances/composeAffordanceLayer.ts:272 (worldOf)
- scenario: Give a diagonal segment outline from (0, 0) to (100, 100) a target rotated by -45 degrees and use custom paint to draw a highlight at the top of its world bounds. The segment lands horizontally, but the world bounds supplied to the callback span about 141 world units vertically because the corners of the local AABB are transformed. The reference describes the world-axis box around the shape, so the bounds should describe the transformed outline.
- evidence: read
- severity: low
- fix:
- size: function
- cause: bounds taken before transforming an outline
- confidence: sure

## A short control handle captures a press on the anchor painted over it

- where: packages/core/src/affordances/pathAnchors.ts:207 (createPathAnchorAffordances)
- scenario: Edit a cubic whose selected start anchor is at screen (50, 50) and whose outgoing control is at (52, 50). The overlay paints that anchor's filled square after its control dot. Pressing the center of the square returns `controlOut:0` and a drag adjusts the tangent. It should grab the anchor at the visible marker's center. The two-pixel separation can result simply from zooming out.
- evidence: read
- severity: medium
- fix: packages/core/src/domains/paths/anchorMarkers.ts
- size: design
- cause: separate hit passes impose control priority while painting interleaves controls and anchors
- confidence: sure

## Filtering a custom selection overlay disables visible fillet widget hits

- where: packages/core/src/affordances/hitAffordanceRegions.ts:64 (hitAffordanceRegions)
- scenario: Keep the path-edit overlay and both `path-edit.anchors` and `path-edit.fillets` visible, but omit a custom selection overlay from the view's painted stack. The fillet widget still paints. The hit walk passes its region's `path-edit.fillets` id through the affordance-level predicate from `buildAffordanceAt`, which classifies every id except `path-edit.anchors` as selection chrome and rejects the part. Pressing the visible widget should still reach its fillet action.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/affordanceAt.ts
- size: function
- cause: one predicate applies layer-carrier rules to both affordance ids and supplemental region ids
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
<!-- done: 4 findings, files read: 8 -->
