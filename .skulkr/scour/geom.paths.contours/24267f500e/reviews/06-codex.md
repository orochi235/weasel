## Bending across a spine corner distorts the fit when a shape anchor lands on the corner
- where: packages/geom/src/paths/bendAlongPath.ts:87 (appendBent)
- scenario: Bend the open shape `M0 0 L10 0 L20 0 M0 4 L20 4` along `M0 0 L10 0 L10 10`. The top edge is offset by -2. The segment arriving at station 10 ends at the outgoing frame's point (12, 0), even though its preceding samples lie on y = -2. The fit curves toward (12, 0) instead of joining the offset legs through their miter at (12, -2). Removing the redundant middle anchor enables the miter on the same geometry.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/bendWarp.ts
- size: design
- cause: spine breaks joined only within source segments
- confidence: sure

## A move followed by close loses its dot bounds
- where: packages/geom/src/paths/bounds.ts:69 (drawnBoundsOf)
- scenario: `M5 5 Z` is kept as a drawn dot by the contour reader for stroking, just like `M5 5 L5 5`. The bounds reader ignores the close and returns null, so `boundsOfPath` puts the dot's box at the origin and `boundsOfPaths` drops it from an envelope.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: close commands unconditionally ignored
- confidence: sure

## Rebasing an implicit start shifts every corner spec to the previous anchor
- where: packages/geom/src/paths/builder.ts:78 (setOrigin)
- scenario: Seed a builder from a polygon with commands `L10 0 L10 10 L0 10 Z` and a bevel spec at index 0, on (10, 0). Call `setOrigin(100, 100)` and build. Rebasing inserts an explicit move at (0, 0) and retains the corner array untouched. The bevel now cuts (0, 0), although rebasing should preserve the drawn outline.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: inserted anchor does not renumber corner specs
- confidence: sure

## An empty open polyline contributes a point at the origin
- where: packages/geom/src/paths/builder.ts:213 (polylineFromPoints)
- scenario: Pass `polylineFromPoints([])` and a rectangle at (100, 100) to `boundsOfPaths`. The empty point list produces a zero-size rectangle at the origin, which the bounds reader treats as drawn. The envelope stretches to (0, 0) even though the rectangle at (100, 100) is the only input with points.
- evidence: read
- severity: low
- fix:
- size: line
- cause: empty polyline represented as a rectangle
- confidence: sure

## Large integer side counts can lock up polygon and star construction
- where: packages/geom/src/paths/builder.ts:312 (requireCount)
- scenario: Pass `1e20` for polygon sides or star points, for example from a numeric input. The integer check accepts it and the builder starts pushing coordinates synchronously until memory is exhausted. A count that cannot fit the command or coordinate arrays should fail before allocating vertices.
- evidence: read
- severity: low
- fix:
- size: function
- cause: count validation lacks a representable upper limit
- confidence: sure

## Corner decoding moves the implicit start of an origin-relative path to (0, 0)
- where: packages/geom/src/paths/cornerSegments.ts:65 (decodeContours)
- scenario: Decode a polygon whose origin is (1000, 1000) and whose local commands are `L10 0 L10 10 Z`. Its first and closing edges should meet at (1000, 1000). The decoder reads explicit coordinates in world space but leaves the walker's initial pen at (0, 0). A corner spec added at (1010, 1000) can therefore expand a small displaced triangle into one with edges extending to the global origin.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: segment walker starts in a different coordinate frame from explicit coordinates
- confidence: sure

## Fill-side probes reverse the outside of a thin strip beside another shape
- where: packages/geom/src/paths/contourSides.ts:62 (outsideSide)
- scenario: Test the contour of a 100-unit-wide strip spanning y = 0 to 0.005, headed right on its top edge, with a separate filled rectangle above it spanning y = -1 to -0.001 and covering the top edge's midpoint in x. The first normal probe at y = -0.01 lands in the separate rectangle and the other at y = 0.01 is past the strip. The function returns -1, pointing into the strip, where the local outside is +1. A grow operation can send the strip's offset edges inward.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: first asymmetric probe can cross unrelated boundaries
- confidence: sure

## Restoring one corner can redraw another corner the result already holds
- where: packages/geom/src/paths/cornerRestore.ts:246 (failedPlacements)
- scenario: Use an open source `M0 20 L0 0 L10 0 L10 2 L20 2` with radius-10 bevels at (0, 0) and (10, 0). The latter has a trace from (8, 0) to (10, 2). Restore only that trace onto `M0 20 L0 0 L8 0 L10 2 L10 2 L20 2`, retaining an existing radius-10 bevel at (0, 0). Before folding, the existing bevel's setback clamps to 8. After folding, the two radius-10 requests share a 10-unit edge, so its setback clamps to 5. The restored bevel still matches both trace endpoints, so verification accepts the change to the existing bevel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: verification excludes existing neighboring cuts
- confidence: sure

## Bending a long segment near an endpoint leaves the grabbed point behind the pointer
- where: packages/geom/src/paths/bendSegment.ts:37 (bendSegment)
- scenario: Grab the point 20 px into a 1000 px straight segment using a 5 px hit tolerance, then drag it 100 px perpendicular to the segment. Hit testing permits the grip at t = 0.02. Bend weights target t = 0.05, so the actual held point moves only about 42 px even though the API promises the displacement at the grip. The handle-length limit can still apply if hit testing and the bend agree about where the grip is held.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/anchorEdits.ts
- size: function
- cause: grip acceptance and bend parameter limits use different criteria
- confidence: sure

## Files read

packages/geom/src/paths/arcRun.ts
packages/geom/src/paths/bendAlongPath.ts
packages/geom/src/paths/bendSegment.ts
packages/geom/src/paths/bounds.ts
packages/geom/src/paths/boundsOfPaths.ts
packages/geom/src/paths/builder.ts
packages/geom/src/paths/compose.ts
packages/geom/src/paths/contourSamples.ts
packages/geom/src/paths/contourSides.ts
packages/geom/src/paths/cornerCarry.ts
packages/geom/src/paths/cornerOffset.ts
packages/geom/src/paths/cornerRestore.ts
packages/geom/src/paths/cornerSegments.ts
<!-- done: 9 findings, files read: 13 -->
