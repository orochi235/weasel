## The curvature comb points in the wrong direction at quadratic joins
- where: packages/geom/src/curves/curvatureSource.ts:16 (curvatureSourceOf)
- scenario: Set the curve lab to quadratic with anchors at (0,0), (30,0), and (30,30). Its 65-sample comb reads t=0.5 exactly. Curvature comes from the outgoing quadratic, whose tangent is proportional to (3.54,13.54). The central difference straddles the join and instead gives a roughly 45-degree tangent, tilting the tooth away from the normal of the piece whose curvature it displays.
- evidence: read
- severity: medium
- fix: packages/geom/src/curves/types.ts, packages/geom/src/curves/bezierQuadratic.ts, packages/geom/src/curves/bezierCubic.ts, packages/geom/src/curves/nurbs.ts, packages/geom/src/curves/spiro.ts
- size: design
- cause: central difference crosses a piece boundary
- confidence: sure

## A distant NURBS control point can suppress real curvature at an endpoint
- where: packages/geom/src/curves/nurbs.ts:221 (nurbs.curvatureAt)
- scenario: Read t=0 for controls (0,0), (1,0), (1,1), (10000,1) with weights 1, 0.001, 1, 1. The first derivative is (0.003,0) and the second derivative has a y component of 6, giving nonzero curvature. The full control polygon sets a minimum speed of about 0.01, so the endpoint returns zero. Moving the last control point closer changes this zero decision even though neither endpoint derivative changes.
- evidence: read
- severity: low
- size: function
- cause: local direction tested against global control polygon length
- confidence: sure

## Translating disjoint curves far from the origin can turn them into intersections
- where: packages/geom/src/intersect/curveContact.ts:42 (curvePair)
- scenario: Pass two straight quadratic Béziers to segmentCrossings, each with x coordinates 100000000, 100000005, 100000010. One has y=0 at every control point and the other has y=0.00005. Their hulls pass the 0.0001 subdivision margin, then the endpoint foot keeps the same x and meetsAt accepts the remaining y gap against a reach of about 0.0001. The same paths at x=0 give no intersections. The y gap is representable at either position and should never count as a contact.
- evidence: read
- severity: medium
- size: function
- cause: contact tolerance uses the largest absolute coordinate for both axes
- confidence: sure

## Segment intersection skips every boundary of a compound region
- where: packages/geom/src/hitRegion.ts:126 (segmentMeets)
- scenario: Build a compound region from the square (0,0)–(10,10) and test the segment from (-5,5) to (15,5). Both endpoints are outside and the compound region stores its square in boundaries, with an empty ring. segmentMeets returns false while segmentEnters returns true for the same segment and region. They should both return true.
- evidence: read
- severity: low
- size: function
- cause: intersection walk uses only the single-ring field
- confidence: sure

## The opcode lookup promises a coordinate count for unknown codes
- where: packages/geom/src/commands.ts:52 (pathCommandCoordCount)
- scenario: A consumer decoding a command buffer can pass its next byte directly to the public lookup. For an unrecognized byte such as 255, TypeScript allows the consumer to add the result to a numeric coordinate offset without a guard. At runtime the result is undefined and the offset becomes NaN. The adjacent walker explicitly handles unknown codes, so the unchecked lookup should expose that outcome in its type.
- evidence: read
- severity: low
- size: design
- cause: lookup return type omits missing entries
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
