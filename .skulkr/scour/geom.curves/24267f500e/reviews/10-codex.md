## Curvature comb uses the wrong normal at a corner between curve segments
- where: packages/geom/src/curves/curvatureSource.ts:16 (curvatureSourceOf)
- scenario: Give the cubic representation anchors (0,0), (10,0), (10,10). At the middle anchor set its incoming handle to (7,0) and outgoing handle to (10,3), and set the final incoming handle to (13,7). At t = 0.5 the signed curvature comes from the outgoing cubic, whose tangent is vertical, while the central difference also samples the incoming horizontal cubic and gives a diagonal tangent. The curve lab samples this exact join and draws a tooth tilted away from the normal of the segment that supplied the curvature.
- evidence: read
- severity: medium
- fix: packages/geom/src/curves/types.ts, packages/geom/src/curves/bezierCubic.ts
- size: design
- cause: tangent and curvature use different sides of the join
- confidence: sure

## Segment intersection misses crossings through compound regions
- where: packages/geom/src/hitRegion.ts:131 (segmentMeets)
- scenario: Build a compound region with the single ring [0,0,10,0,10,10,0,10]. The segment from (-1,5) to (11,5) enters the region, but segmentMeets reports false because neither endpoint is covered and compoundRegion stores its edges in boundaries, leaving ring empty. The segment shares a ten-unit stretch with the region.
- evidence: read
- severity: medium
- size: function
- cause: boundary scan skips compound rings
- confidence: sure

## Moving disjoint quadratics far from the origin creates false contacts
- where: packages/geom/src/intersect/curveContact.ts:45 (curvePair)
- scenario: Use segmentCrossings on the quadratics with controls (X,0), (X+5,0), (X+10,0) and (X,0.00005), (X+5,0.00005), (X+10,0.00005). At X = 0 the query returns no contacts. At X = 100000000 the same gap is accepted as an endpoint contact because reach grows to about 0.0001. The y gap is unchanged and the curves are disjoint at either position.
- evidence: read
- severity: medium
- size: function
- cause: absolute x coordinates inflate tolerance for a y-only gap
- confidence: sure

## Offset flattening accepts a chord that clips a bevel join beyond tolerance
- where: packages/geom/src/flatten.ts:80 (edgesWithin)
- scenario: Tessellate a width-20 bevel stroke for M-20 0 L0 0 Q19 0.2 20 0 L20 -20 at tolerance 0.5. The quadratic is joined at both ends, so the test accepts a single horizontal chord using only the across-chord bound of about 0.394. Its true outer offset at the end is about (21.961,9.806). The approximated bevel runs from (20,10) to (30,0), leaving that offset point about 1.25 units outside the stroke. The joined line and bevel do not cover the omitted along-chord component.
- evidence: read
- severity: medium
- size: function
- cause: assumes adjoining edges cover tangential offset at every join
- confidence: sure

## Command coordinate lookup returns undefined through a number return type
- where: packages/geom/src/commands.ts:52 (pathCommandCoordCount)
- scenario: Read an opcode from a Uint8Array and call pathCommandCoordCount before advancing a cursor, as the command walker does. Opcode 99, which the walker tests as an unknown command, is accepted by the lookup's public number parameter. The return type allows the caller to add the result directly to its coordinate cursor, but the lookup returns undefined and the cursor becomes NaN. The type needs to expose the missing entry, or the lookup needs to reject unknown commands.
- evidence: read
- severity: low
- fix: packages/geom/src/along/pathTable.ts, packages/geom/src/paths/cornerCarry.ts, packages/geom/src/paths/anchorValues.ts, packages/geom/src/paths/transform.ts
- size: design
- cause: unchecked lookup exposed as total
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
