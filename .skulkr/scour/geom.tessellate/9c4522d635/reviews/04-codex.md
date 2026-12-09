## A crossing borrows one edge's anchor colors for both edges
- where: packages/geom/src/tessellate/crossings.ts:135 (cutAtCrossings)
- scenario: Tessellate the bow tie M0 0 L10 10 L0 10 L10 0 Z with per-anchor colors, assigning red to the first two anchors and blue to the last two. The intersection carries the anchor pair of whichever diagonal the sweep visits first, including on pieces of the other diagonal. The blue diagonal then interpolates toward red at the cut instead of preserving its color there.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/tessellate.ts
- size: design
- cause: junction identity also stores a single edge's interpolation data
- confidence: sure

## Cutting a shared edge at another contour's corner substitutes the corner's anchor
- where: packages/geom/src/tessellate/crossings.ts:207 (cutAt)
- scenario: Union two same-winding rectangles [0,10]×[0,10] and [10,20]×[3,7] by tessellating their nonzero compound path. At (10,3) and (10,7) the vertical side of the first rectangle has surviving boundary pieces. Their cut vertices use the second rectangle's anchor colors instead of interpolation along the first rectangle's side.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/tessellate.ts
- size: design
- cause: contact cuts copy the touching vertex's interpolation data
- confidence: sure

## Collinear contacts bypass the even-odd resolver's work limit
- where: packages/geom/src/tessellate/crossings.ts:84 (resolve)
- scenario: Feed 256 overlapping rectangles [i,i+256]×[0,10] for i=0 through 255 to the even-odd tessellator. Their 1024 edges fit the budget with zero proper crossings, yet their shared horizontal sides are cut at tens of thousands of interior endpoints. Each resulting piece scans all 1024 edges, exceeding the stated work limit by two orders of magnitude with no stencil fallback.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: budget counts interior crossings only
- confidence: sure

## A marker inset can erase an untouched endpoint
- where: packages/geom/src/tessellate/trim.ts:102 (trimPolyline)
- scenario: Call trimPolyline on [(10000,0),(10000.003,0),(10000.003,1)] with zero start inset and end inset 0.25. The head is within the coordinate-based snap distance of the next vertex, so the output starts at (10000.003,0) and loses the entire initial horizontal segment and its anchor metadata. A zero start inset should retain the original start. The same rule can erase an untouched short final segment when trimming only the start.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: endpoint snapping applies to ends with zero inset
- confidence: sure

## Curve positions use untranslated handles with translated endpoints
- where: packages/geom/src/tessellate/atCurve.ts:34 (polylineAtCurve)
- scenario: Flatten M0 0 Q5 10 10 0 and translate every polyline point up by 100. Query segment 0 at t=0.5 with the source path's length-table run, as the function allows for a copy moved elsewhere. The function returns (5,55) by combining the translated endpoints with the old control point (5,10). The point should be (5,105), and its polyline measure should match the original curve's midpoint measure.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: only endpoints move into the polyline's frame
- confidence: sure

## Curve lookup drops the exact position when a closed curve flattens to one point
- where: packages/geom/src/tessellate/atCurve.ts:28 (polylineAtCurve)
- scenario: Build the default path length table for M0 0 Q0 10 0 0 Z, then flatten the same path with tolerance 10. The coarse flattening accepts a single zero-length chord and drops its duplicate endpoint. Looking up segment 0 at t=0.5 with the length-table run then returns (0,0) without reading the available controls. Its length on the coarse polyline is zero, but its exact curve point should be (0,5).
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: only one duplicate closing point is removed
- confidence: sure

## The contact sweep does quadratic work on vertically stacked disjoint contours
- where: packages/geom/src/tessellate/evenOdd.ts:78 (anyContact)
- scenario: Import a compound even-odd path of 20,000 disjoint rectangles, each spanning x=0 to x=10 and y=3i to y=3i+1. The x sweep compares almost every contour pair before the y test rejects it, performing billions of checks on an outline without any contact. This happens before the resolver's stencil fallback can limit work.
- evidence: read
- severity: medium
- fix: packages/geom/src/tessellate/nesting.ts
- size: design
- cause: broad-phase ordering only indexes x
- confidence: sure

## A distant component can make a valid small contour disappear
- where: packages/geom/src/tessellate/crossings.ts:173 (contactTolerance)
- scenario: Tessellate an even-odd compound path containing a square from (0,0) to (0.005,0.005) and another from (10000000,0) to (10000010,10). Float32 path coordinates can represent both squares in that frame. The shared contact tolerance is about 0.01, so even the small square's adjacent edges trigger the resolver. Welding merges its opposite corners and all its pieces vanish. The distant square should have no effect on the small square's fill.
- evidence: read
- severity: low
- fix: packages/geom/src/tessellate/evenOdd.ts
- size: design
- cause: contact and weld distances scale with the compound path's full extent
- confidence: sure

## A trim inside a short chord jumps back to the previous vertex
- where: packages/geom/src/tessellate/trim.ts:38 (sampleAt)
- scenario: Trim 2.5e-10 from the start of [(0,0),(5e-10,0),(1,0)] and 0.25 from its end. The total kept length passes the empty-run test, but the positive first chord is treated as zero length and the sample fraction becomes 0 instead of 0.5. The subsequent snap can also discard that sample and jump to the second vertex. A cut through a nonzero chord should use its fractional position and corresponding width and anchor values.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: the minimum kept-run length is reused as a zero-chord threshold
- confidence: sure

## Importing the polyline helpers requires the optional fill dependency
- where: packages/geom/src/tessellate/index.ts:8 (tessellate re-export)
- scenario: Install @weasel-js/geom without its optional earcut peer and run a native ESM script that imports only extractPolylines from @weasel-js/geom/tessellate. The entry point statically re-exports tessellate, whose module imports earcut. Loading fails before the consumer can use the polyline helper, contrary to the entry point's documented dependency boundary.
- evidence: read
- severity: medium
- fix: packages/geom/package.json, packages/geom/tsup.config.ts
- size: design
- cause: dependency-free helpers share an entry point with a static optional-peer import
- confidence: sure

## Files read

packages/geom/src/tessellate/anchorParams.ts
packages/geom/src/tessellate/atCurve.ts
packages/geom/src/tessellate/crossings.ts
packages/geom/src/tessellate/evenOdd.ts
packages/geom/src/tessellate/index.ts
packages/geom/src/tessellate/mesh.ts
packages/geom/src/tessellate/nesting.ts
packages/geom/src/tessellate/polyline.ts
packages/geom/src/tessellate/sweep.ts
packages/geom/src/tessellate/tessellate.ts
packages/geom/src/tessellate/trim.ts

<!-- done: 10 findings, files read: 11 -->
