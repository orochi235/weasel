## Quadratic representation adds corners at smooth interior anchors
- where: packages/geom/src/curves/bezierQuadratic.ts:7 (quadControl)
- scenario: In Curve Lab, set the shared anchors to (0,0), (10,0), (10,10). The default handle direction at the middle anchor is diagonal. Averaging each pair of cubic handles gives quadratic controls near (5.49,-1.18) and (11.18,4.51). The incoming tangent at (10,0) is proportional to (4.51,1.18), while the outgoing tangent is proportional to (1.18,4.51). The curve turns abruptly at the anchor despite deriving both segments from smooth handles and exposing no corner or handle control in this representation.
- evidence: read
- severity: low
- fix: packages/geom/src/curves/anchorHandles.ts if the tangent construction is shared
- size: design
- cause: independent control-point averaging does not preserve the shared tangent
- confidence: sure

## Segment contact skips all edges of a compound region
- where: packages/geom/src/hitRegion.ts:126 (segmentMeets)
- scenario: For a compound region with ring [0,0,10,0,10,10,0,10], the segment from (-5,5) to (15,5) enters the interior and crosses two boundary edges. segmentEnters returns true, but segmentMeets returns false. Both endpoints are outside and compoundRegion puts the edges in boundaries, leaving ring empty.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: boundary traversal ignores the compound representation
- confidence: sure

## Opcode lookup declares a numeric result for unsupported command codes
- where: packages/geom/src/commands.ts:52 (pathCommandCoordCount)
- scenario: A consumer walking a Uint8Array of stored or imported commands can pass an unsupported opcode such as 5 to the public helper. The signature allows using its return value immediately to advance a coordinate cursor, but the result is undefined and the cursor becomes NaN. The adjacent forEachSegment explicitly checks this same lookup for undefined before advancing.
- evidence: read
- severity: low
- fix: packages/geom/src/index.ts if the public export changes
- size: design
- cause: the return type omits the missing lookup result
- confidence: sure

## Translating parallel curves can create false crossings
- where: packages/geom/src/intersect/curveContact.ts:42 (curvePair)
- scenario: Pass segmentCrossings two straight quadratic Béziers with x controls [0,5,10] each, one at y=0 and one at y=0.00005. The gap exceeds the allowed reach and there are no crossings. Add 100000000 to each x coordinate, as with small geometry placed far from the origin. The same y gap passes the subdivision boxes and the contact reach of about 0.0001, so contactAtEnd accepts the separated corresponding endpoints. Translation leaves the separation intact, and the y gap is explicitly represented throughout.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: one tolerance derived from the largest absolute coordinate is applied to both axes
- confidence: sure

## Curvature comb uses a tangent from both sides of an explicit corner
- where: packages/geom/src/curves/curvatureSource.ts:16 (curvatureSourceOf)
- scenario: Give the cubic representation anchors (0,0), (10,0), (20,10), with middle handles in=(7,0), out=(10,3) and last in=(12,10). The two-segment curve approaches the middle horizontally and leaves vertically with nonzero curvature. Curve Lab's 65-sample comb samples t=0.5, where curvatureAt selects the outgoing piece but tangentAt averages samples from both pieces. The tooth points diagonally instead of along the outgoing piece's horizontal normal.
- evidence: read
- severity: low
- fix: packages/geom/src/curves/types.ts, packages/geom/src/curves/bezierCubic.ts if the representation supplies its own tangent
- size: design
- cause: finite difference straddles a join where the curvature lookup is one-sided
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

<!-- done: 5 findings, files read: 19 -->
