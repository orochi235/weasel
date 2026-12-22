## Interpolating equivalent closing-corner specs can halve their setback
- where: packages/geom/src/paths/cornerSpec.ts:122 (lerpCorners)
- scenario: Interpolate two copies of M0 0 L100 0 L100 100 L0 100 L0 0 Z through pathPoseDescriptor.lerp. Set a round setback of 20 on the first anchor in one copy and on the explicit closing line's endpoint in the other. Both endpoints render the same cut. At halfway both slots have setback 10 and expansion uses only the first slot, so a stationary corner visibly shrinks.
- evidence: read
- severity: medium
- fix: packages/core/src/core/geometry/pathPoseDescriptor.ts
- size: design
- cause: interpolation pairs slots without resolving closing aliases
- confidence: sure

## Writing the closing alias can silently leave the old corner in effect
- where: packages/geom/src/paths/cornerSpec.ts:76 (withCorners)
- scenario: On M0 0 L100 0 L100 100 L0 100 L0 0 Z set anchor 0 to a round setback of 20, then set anchor 4 to a bevel setback of 10. The write is accepted and both indices resolve to the same corner frame, but the drawn corner stays round with setback 20. The reverse write order changes the drawn corner as expected.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: closing alias invalidation only runs from first anchor to alias
- confidence: sure

## Expanding an unrelated corner replaces a closing curve's endpoint color with the move color
- where: packages/geom/src/paths/corners.ts:281 (emitContour)
- scenario: Give M0 0 L100 0 L100 100 C70 100 0 30 0 0 Z different per-command colors at M and C and round the corner at (100,0). The emitted closing cubic maps back to the M command in anchorSources, causing remapPerAnchor to replace the closing cubic's separately stored endpoint color even though the corner at the seam was untouched.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/cornerSegments.ts
- size: function
- cause: folded closing curve loses its drawn-command source
- confidence: sure

## The same straight geometry can hide two crossings when encoded with C
- where: packages/geom/src/paths/crossingsAmong.ts:163 (split)
- scenario: Compare M0 -0.00002 C33 0.00002 67 0.00002 100 -0.00002 with a horizontal segment from (0,0) to (100,0). The bowed cubic is below the segment at both ends and above it in the middle. Using L for the horizontal returns both crossings, while C33 0 67 0 100 0 returns none because both curves qualify as flat and their chords are parallel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parallel chords terminate subdivision while the curves can still cross
- confidence: sure

## A line touching a cubic at an interior extremum is reported as a transverse crossing
- where: packages/geom/src/paths/crossingsAmong.ts:123 (lineCurveCrossings)
- scenario: Intersect M0 3 C10 -1 20 -1 30 3 with a horizontal L from (0,0) to (30,0). The cubic touches the line at (15,0) and stays above it on both sides. The exact-zero extremum is returned as a crossing even though the signed distance has no sign change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: zero extremum accepted without checking the adjacent signs
- confidence: sure

## Cubic contour reading drops degenerate rectangle sides despite keepEmpty
- where: packages/geom/src/paths/cubicContours.ts:137 (rectContours)
- scenario: Use mapContours with keepEmpty true on a rect at (0,0) with width 0 and height 30. Its mapper gets two sides, while the corresponding explicit polygon M0 0 L0 0 L0 30 L0 30 L0 0 Z gives four. Readers that keep one sample or value per side lose the collapsed rectangle sides.
- evidence: read
- severity: low
- fix:
- size: function
- cause: rectangle conversion ignores keepEmpty
- confidence: sure

## Drape scans every selected anchor for every segment on an interactive drag
- where: packages/geom/src/paths/drape.ts:180 (drapeBand)
- scenario: Select all 20,000 anchors of one imported closed outline and drag with Drape enabled. On each overlay refresh the band builds 120,000 reach edges and scans all of them for each of 20,000 segments, over 2 billion edge checks before counting the nearest-source scans. The whole outline is already in reach. The resulting synchronous work stalls the drag.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: every segment scans the full unsorted selection reach list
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
