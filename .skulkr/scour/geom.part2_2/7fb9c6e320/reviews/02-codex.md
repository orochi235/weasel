## A closed out-and-back segment survives fill resolution as a filled boundary
- where: packages/geom/src/resolvedFill.ts:42 (resolveFlatFill)
- scenario: Draw `M0 0 L10 0 L0 0 Z` and call `pathIntersectsRect` with a rectangle spanning x=4 to 6 and y=-1 to 1. The flattened run passes the three-point check because the start appears twice. The ring resolver skips the two backtracking edges as neighbors, and its single-ring fallback returns the ring as a shell. The rectangle then hits that shell even though the closed path has no filled region.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/ringFill.ts
- size: function
- cause: adjacent overlapping edges skipped by ring resolution
- confidence: sure

## Files read

packages/geom/src/portCurve.ts
packages/geom/src/portCurve2.ts
packages/geom/src/poseFrame.ts
packages/geom/src/poseRotation.ts
packages/geom/src/pxExtent.ts
packages/geom/src/resolvedFill.ts
packages/geom/src/scalar.ts
packages/geom/src/screenBand.ts

<!-- done: 1 findings, files read: 8 -->
