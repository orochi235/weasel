## Writing a corner through the closing-line alias can leave the original corner unchanged
- where: packages/geom/src/paths/cornerSpec.ts:100 (cornerSlots)
- scenario: On `M0 0 L100 0 L100 100 L0 100 L0 0 Z`, set anchor 0 to a round corner with radius 10, then set anchor 4 to bevel with radius 20. `cornerFrameAt` treats both indices as the same corner, but the second write leaves the first spec in place, so the visible corner stays round. Clearing through index 4 likewise leaves the cut visible.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cornerSpec.ts
- size: function
- cause: one-way alias handling in the setter
- confidence: sure

## Rounding another anchor changes the source of an untouched closing cubic endpoint
- where: packages/geom/src/paths/corners.ts:282 (emitContour)
- scenario: For `M0 0 L100 0 L100 100 C60 110 0 60 0 0 Z`, give the move and final cubic endpoint distinct per-command vertex colors, then bevel the corner at anchor 1. The closing cubic remains intact, but its final endpoint is mapped to the move's color. It should retain the color of the original cubic endpoint, as the closing line already does.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cornerSegments.ts
- size: function
- cause: folded closing cubic loses its separate source index
- confidence: sure

## Encoding a straight edge as a cubic can hide two crossings
- where: packages/geom/src/paths/crossingsAmong.ts:172 (split)
- scenario: Intersect a cubic with controls `(0,-0.004), (3333,0.004), (6667,0.004), (10000,-0.004)` with the horizontal edge from `(0,0)` to `(10000,0)`. The curve is above the edge at its midpoint and below it at the ends. A line command finds both crossings. If an imported path encodes that same horizontal edge as a cubic with controls at its thirds, both pieces pass the 0.01 flatness threshold, their parallel chords yield no seed, and both crossings disappear.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/crossingsAmong.ts
- size: function
- cause: chord flatness used as a guarantee of intersection topology
- confidence: sure

## A line tangent to a cubic is reported as a transverse crossing
- where: packages/geom/src/paths/crossingsAmong.ts:138 (lineCurveCrossings)
- scenario: Intersect the horizontal line from `(0,0)` to `(12,0)` with the cubic `(0,3), (4,-1), (8,-1), (12,3)`. Its signed distance is `3(2t-1)^2`, so it touches at the midpoint and stays on the same side. The zero at the interval boundary is reported as a crossing and `mergeRegion` uses it as a split point, although the curve never crosses the edge.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/crossingsAmong.ts
- size: function
- cause: extrema roots accepted without testing their sign on either side
- confidence: sure

## A corner changes size during a tween between identical outlines
- where: packages/geom/src/paths/cornerSpec.ts:129 (lerpCorners)
- scenario: Tween two copies of an explicitly line-closed square through `pathPoseDescriptor.lerp`. Both have the same round corner with setback 20 at the seam, but one stores it at the move and the other stores it at the closing line's endpoint. At the midpoint both slots receive a setback of 10, and expansion draws the move's setback of 10. The visible corner should remain at 20 throughout.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/pathPoseDescriptor.ts
- size: function
- cause: interpolation treats the two names of one corner as independent slots
- confidence: sure

## The resolved path's type can promise corner data that expansion removed
- where: packages/geom/src/paths/corners.ts:171 (resolveCorners)
- scenario: A caller constructs `const edited = { ...polygon, corners: [{ shape: 'round' as const, radius: 10 }] }` and reads `resolveCorners(edited).corners.length` for metadata during export. This typechecks with required `corners` carried through generic `P`, but the result has no `corners` property and the read throws. The signature should type the polygon result with its actual fields.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/corners.ts
- size: design
- cause: generic identity signature for a geometry rewrite
- confidence: sure

## Drape measures and draws around the discarded tips of rounded corners
- where: packages/geom/src/paths/drape.ts:105 (measureAnchorPath)
- scenario: In the drape tool, drag the first anchor of `M0 0 L100 0 L100 10 L200 10` with a round setback of 10 at `(100,0)`, at unit zoom and radius 108 pixels. The drawn distance to the sharp anchor at `(100,10)` is about 105.7 pixels, so it should receive some influence. Drape uses the bare anchor set, measures 110 pixels, leaves the anchor stationary, and draws the band through the hidden sharp tip.
- evidence: read
- severity: medium
- fix: packages/path-tools/src/drape/drape.ts
- size: design
- cause: the anchor measurement and band receive no resolved corner geometry
- confidence: sure

## Files read
packages/geom/src/paths/cornerShape.ts
packages/geom/src/paths/cornerSpec.ts
packages/geom/src/paths/corners.ts
packages/geom/src/paths/crossingsAmong.ts
packages/geom/src/paths/cubicContours.ts
packages/geom/src/paths/cubicMath.ts
packages/geom/src/paths/curvature.ts
packages/geom/src/paths/drape.ts
<!-- done: 7 findings, files read: 8 -->
