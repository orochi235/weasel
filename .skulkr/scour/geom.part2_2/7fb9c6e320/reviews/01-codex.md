## A collapsed closed triangle contributes a boundary to an empty fill
- where: packages/geom/src/resolvedFill.ts:42 (resolveFlatFill)
- scenario: Build a filled polygon with `M 0 0 L 10 0 L 20 0 Z` and marquee it with a rectangle straddling the line near x=10. The three edges are all treated as neighbors by the ring resolver, and its single-ring fast path retains the collinear contour. The resolved boundary therefore makes `pathIntersectsRect` report a fill hit even though the polygon encloses no area.
- evidence: read
- severity: medium
- fix: packages/geom/src/booleans/ringFill.ts, packages/geom/src/booleans/adapter.ts
- size: function
- cause: the ring fast path assumes every three-vertex contour encloses area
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
