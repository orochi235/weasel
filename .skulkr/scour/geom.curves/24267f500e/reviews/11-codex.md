## Curvature combs use the wrong normal at an anchor with broken handles
- where: packages/geom/src/curves/curvatureSource.ts:16 (curvatureSourceOf)
- scenario: With three cubic Bézier anchors, set the middle anchor's incoming handle directly to its left and its outgoing handle directly above it. At t=0.5 the representation takes the curvature from the outgoing segment, but the central difference straddles the join and reports a diagonal tangent. If the outgoing segment has nonzero curvature, the tooth points diagonally instead of normal to that segment.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: tangent samples straddle a segment join
- confidence: sure

## A distant NURBS anchor can erase curvature from an unchanged end
- where: packages/geom/src/curves/nurbs.ts:221 (curvatureAt)
- scenario: With seven unit-weight anchors starting at (0,0), (0.01,0), (0.02,0.01), and (0.03,0.02), move the seventh anchor to (1000000,0). The start still has speed 0.12 and a nonzero turn. The distant anchor cannot affect that knot span, but it raises the speed cutoff above 0.12, so the curvature comb reports zero at the start.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: global control polygon sets a local derivative threshold
- confidence: sure

## Containment can stall on a straight polygon trace
- where: packages/geom/src/hitRegion.ts:96 (ringInteriorPoint)
- scenario: Ask pathContainsPolygon whether a filled polygon contains a long straight pointer trace with distinct, increasing y coordinates. The trace has no resolved fill, so the fallback asks polygonRegion for an interior point. Each of roughly N height bands retries N heights and scans N edges at each height, even though the two crossings of the straight trace coincide everywhere. A few hundred points can mean tens of millions of edge visits for a query that should quickly report no interior.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full scan at every retry for every empty band
- confidence: sure

## Segment contact skips every boundary of a compound region
- where: packages/geom/src/hitRegion.ts:131 (segmentMeets)
- scenario: Pass a compoundRegion made from the square (0,0)–(10,10) and test the segment from (-5,5) to (15,5). Both endpoints are outside and compoundRegion leaves ring empty, so segmentMeets returns false even though the segment crosses two of its edges. segmentEnters reads the compound boundary and returns true for the same inputs.
- evidence: read
- severity: low
- fix:
- size: line
- cause: checks ring but ignores boundaries
- confidence: sure

## Curve contacts appear between disjoint paths after translation
- where: packages/geom/src/intersect/curveContact.ts:45 (curvePair)
- scenario: Pass segmentCrossings two straight quadratics with x controls [100000,100005,100010] and y controls [0,5,10] and [0.00000005,5.00000005,10.00000005]. The world x offset gives the pair a reach near 0.0000001, so contactAtEnd accepts the gap as a hit. Move both curves left by 100000 and the same gap is rejected.
- evidence: read
- severity: low
- fix:
- size: function
- cause: absolute world coordinates set the contact tolerance
- confidence: sure

## Coordinate-count lookup promises a number for unsupported path bytes
- where: packages/geom/src/commands.ts:52 (pathCommandCoordCount)
- scenario: A command stream reader totals the coordinate counts before accepting a stored stream. An unknown opcode byte such as 5 typechecks as a lookup argument, and adding its result to the total gives NaN even though the API declares a numeric result. The lookup should expose the possibility of an unsupported opcode or reject it explicitly, as forEachSegment does.
- evidence: read
- severity: low
- fix:
- size: design
- cause: return type omits missing opcode entries
- confidence: sure

## Sampling a Spiro comb repeats the full contour solve for every sample
- where: packages/geom/src/curves/spiro.ts:14 (locate)
- scenario: Enable the 65-tooth curvature comb in Curve Lab and drag a smooth Spiro anchor. A single redraw can solve the same contour 260 times for the comb alone, once for each tooth position and curvature and twice for its tangent. Each solve can iterate a dense system over the whole set of anchors. As the user adds anchors, this can stall pointer feedback even though all samples in that redraw use identical input.
- evidence: read
- severity: medium
- fix: packages/geom/src/curves/curvatureSource.ts, packages/geom/src/curves/types.ts
- size: design
- cause: per-sample evaluation rebuilds the solved contour
- confidence: likely

## A stretched stroke can exceed the flattening tolerance at an open end
- where: packages/geom/src/flatten.ts:98 (edgeWithinIn)
- scenario: Flatten an open quadratic with world controls (0,0), (-0.1, 0.08/17), (10,0), offset 10 and tolerance 0.5. Use the symmetric positive stretch whose inverse, expressed in stroke-space axes aligned with the chord, is T = [[1,-4],[0,0.1]]. Equivalently the stretch is the positive square root of (T Tᵀ)⁻¹. The mapped first leg has direction (15/17,8/17), and its offset delta along the chord is zero. The last leg is nearly horizontal and both legs pass the edge test. Between them the tangent passes through direction (4,1)/√17, where the offset edge extends more than 1.2 units past the start of the chord edge. The function emits only the endpoint even though that gap exceeds 0.5.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: extrema of transformed offset error can occur between control-leg directions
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

<!-- done: 8 findings, files read: 19 -->
