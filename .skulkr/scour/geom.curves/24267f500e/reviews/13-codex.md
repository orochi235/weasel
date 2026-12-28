## An unknown opcode has a declared numeric coordinate count but returns undefined
- where: packages/geom/src/commands.ts:52 (pathCommandCoordCount)
- scenario: The public helper accepts a byte from the same Uint8Array as forEachSegment. Given a stream with an unknown opcode such as 5, which the walker explicitly anticipates and rejects, a caller adding pathCommandCoordCount(5) to its coordinate cursor gets NaN despite the declared number return. The caller needs either a numeric count for accepted opcodes or a detectable failure for an unknown opcode.
- evidence: read
- severity: low
- size: design
- cause: unchecked lookup exposed as a total numeric function
- confidence: sure

## Large drawing coordinates make separated Béziers register as contacts
- where: packages/geom/src/intersect/curveContact.ts:42 (curvePair)
- scenario: Call segmentCrossings with horizontal quadratic controls at x = 1000000, 1000005, 1000010 on each curve. Give every control on the first curve y = 0 and every control on the second y = 0.0000005. The boxes pass the FLAT test and the nearest chord gap is 0.0000005. The pair's reach is about 0.000001, so contactAtEnd and meetsAt accept the gap and report intersections. Neither curve ever leaves its own horizontal line, and their y coordinates are distinguishable even far from the origin in x.
- evidence: read
- severity: low
- size: function
- cause: scalar rounding allowance based on the largest absolute coordinate
- confidence: sure

## Crossing a compound region can miss every boundary
- where: packages/geom/src/hitRegion.ts:131 (segmentMeets)
- scenario: Use compoundRegion with the one square ring [0,0,10,0,10,10,0,10] and query the segment from (-1,5) to (11,5). segmentEnters returns true, while segmentMeets returns false because both endpoints are outside and compoundRegion stores edges in boundaries with an empty ring. The documented boundary-inclusive test should return true whenever segmentEnters does.
- evidence: read
- severity: low
- size: function
- cause: boundary traversal ignores compound boundaries
- confidence: sure

## The subdivision ceiling can return chords outside the requested tolerance
- where: packages/geom/src/flatten.ts:179 (flattenQuadraticRec)
- scenario: Flatten a quadratic from (0,0) through (50000,50000) to (100000,0) at tolerance 0.000001, as a caller working in large world coordinates can request when zooming in. The depth-16 chords adjacent to the apex miss the curve by about 0.00000582 at the middle of each chord, yet are emitted unconditionally. The same fixed ceiling can truncate cubic and arc-length flattening, whose contract also describes the output as within tolerance.
- evidence: read
- severity: low
- size: design
- cause: fixed recursion ceiling overrides the flatness test
- confidence: sure

## A curvature comb tooth points along the wrong normal at an anchor with separate tangents
- where: packages/geom/src/curves/curvatureSource.ts:16 (curvatureSourceOf)
- scenario: The Curve Lab comb samples t = 0.5 for three cubic anchors. Use (0,0), (10,0) with inHandle (7,0) and outHandle (10,3), and (20,10) with inHandle (14,7). segmentAt selects the second cubic at its start, whose tangent is vertical and whose curvature is nonzero. The comb's difference samples the first cubic to the left and second cubic to the right. It produces a diagonal tangent, drawing the tooth obliquely instead of normal to the segment whose curvature it reports.
- evidence: read
- severity: medium
- size: design
- cause: finite difference spans a join where the derivative jumps
- confidence: sure

## A segment along a sloped polygon edge can be reported outside its own region
- where: packages/geom/src/hitRegion.ts:189 (somePiece)
- scenario: Construct polygonRegion from (0,0.1), (10,0.2), (10,0), (0,0), and pass the first edge itself to segmentLeaves. Both endpoints are covered and there is no interior cut. The tested midpoint rounds to (5,0.15000000000000002). The exact boundary comparison gives different cross products, and the sloped ray intersection is to the right of x = 5, so the rounded sample lies outside. The original segment is the boundary and should never leave the region.
- evidence: read
- severity: medium
- size: function
- cause: exact point classification of a rounded midpoint on a known coincident edge
- confidence: sure

## A flat polygon can make the interior probe take cubic time
- where: packages/geom/src/hitRegion.ts:89 (ringInteriorPoint)
- scenario: Test pathContainsPolygon against a filled polygonal box containing a vertical query with thousands of sampled vertices at successive integer heights. The query resolves to no filled pieces, so containment reaches the original ring's interior probe after its edges pass. For each vertex-height band, the two crossing edges have equal x. The midpoint and every fallback probe rescan all edges and produce the same equal crossings, so a 2,000-vertex flat query entails about eight billion edge visits before answering. Flat polygon queries have a boundary but no open interior.
- evidence: read
- severity: medium
- size: function
- cause: full per-band fallback scan even when the crossing edges are coincident throughout the band
- confidence: sure

## Files read

packages/geom/src/bvh/bvhTree.ts
packages/geom/src/bvh/settledCache.ts
packages/geom/src/commands.ts
packages/geom/src/curve.ts
packages/geom/src/curves/anchorHandles.ts
packages/geom/src/curves/bezierCubic.ts
packages/geom/src/curves/bezierQuadratic.ts
packages/geom/src/curves/curvatureSource.ts
packages/geom/src/curves/index.ts
packages/geom/src/curves/nurbs.ts
packages/geom/src/curves/spiro.ts
packages/geom/src/curves/types.ts
packages/geom/src/easingSpec.ts
packages/geom/src/easings.ts
packages/geom/src/flatten.ts
packages/geom/src/glMat3.ts
packages/geom/src/hitRegion.ts
packages/geom/src/index.ts
packages/geom/src/intersect/curveContact.ts

<!-- done: 7 findings, files read: 19 -->
