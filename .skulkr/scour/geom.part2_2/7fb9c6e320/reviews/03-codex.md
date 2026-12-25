## A closed straight-line contour is returned as a filled component
- where: packages/geom/src/resolvedFill.ts:49 (resolveFlatFill)
- scenario: Resolve the fill of an SVG path `M0 0 L10 0 L20 0 Z`, such as a triangle flattened by an edit. The three vertices qualify as a closed subpath and every edge pair is adjacent, so the adapter skips the arrangement and returns the single ring as a shell. The path has zero fill, but the resulting line gets tested as a fill boundary and can register a fill-only lasso intersection.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/adapter.ts
- size: function
- cause: single-ring fast path accepts collinear rings as shells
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
