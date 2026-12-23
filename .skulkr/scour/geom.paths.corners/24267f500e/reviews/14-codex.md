## The corner query misses cuts stored under the other name of a closing anchor
- where: packages/geom/src/paths/cornerSpec.ts:20 (cornerAt)
- scenario: Build M0 0 L20 0 L20 20 L0 0 Z and set a positive bevel on index 3 with withCorner. The expansion cuts the shared anchor at index 0 and cornerFrameAt finds that cut by either index. cornerAt(path, 0) returns null because it looks only at the directly stored slot.
- evidence: read
- severity: low
- fix:
- size: function
- cause: direct slot lookup for a geometric corner query
- confidence: sure

## Expanding a path with an ineffective corner reports invented anchor remapping
- where: packages/geom/src/paths/corners.ts:210 (expand)
- scenario: Set a positive corner on the endpoint of an open M0 0 L20 0 path. No corner can be cut and the two output anchors are the same as the two input anchors. resolveCornersWithSources still returns a Uint32Array, although ResolvedCorners promises null when expansion added no anchors.
- evidence: read
- severity: low
- fix:
- size: function
- cause: selection of expansion by stored radius alone
- confidence: sure

## Coincident curved segments produce spurious crossings at subdivision seams
- where: packages/geom/src/paths/crossingsAmong.ts:202 (split)
- scenario: Pass two copies of the cubic from (0,0) to (100,0) with controls (0,100) and (100,100), as when a contour is duplicated in place. Adjacent flat spans of the two copies meet at their common subdivision endpoint with nonparallel chords. linesCross accepts this, refine finds zero gap immediately, and keep emits a crossing at an interior parameter despite the curves coinciding along their full length.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: chord crossings accepted at overlap seams
- confidence: sure

## A drape band can draw a chord across a newly rounded corner
- where: packages/geom/src/paths/drape.ts:218 (drapeBand)
- scenario: Measure the sharp open polyline (0,0), (40,0), (40,40), then draw the band on those same anchors with a radius-10 round corner on the middle anchor. Select the middle anchor with reach 100. Since the original measure has no cutParts, the live sampler visits only the trimmed runs, never the two corner halves. The stitched run draws straight across the bend instead of following the round outline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live corner halves skipped for measurements of sharp segments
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
packages/geom/src/paths/drapeGeometry.ts

<!-- done: 4 findings, files read: 9 -->
