## Reach skips an independent stroke that is several representable steps ahead
- where: packages/geom/src/paths/reachPath.ts:137 (crossingPieces)
- scenario: Extend the last end of `M9990 0 H10000` toward a vertical stroke at x=10000.005. That position rounds to about 10000.004883 in the originless Float32 path, five representable steps ahead. The search rejects it as an existing touch because its distance is below 0.01. It should extend to the separate stroke.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/reachPath.ts
- size: function
- cause: coordinate-scaled touch filter applies to every crossing
- confidence: sure

## Resampling a skinned curve clears weights on its fitted controls
- where: packages/geom/src/paths/resamplePath.ts:110 (resamplePathTracked)
- scenario: Use the Resample action on a cubic bound wholly to one joint. The fit writes cubic controls, but only anchor command points receive origins. The action passes the null control origins to remapSkin, which assigns zero weights there. Moving the joint can then deform the curve instead of moving the entire outline with it.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/resamplePath.ts
- size: function
- cause: provenance assigned to anchor points only
- confidence: sure

## Fixed anchors can exceed the resample spacing cap
- where: packages/geom/src/paths/resamplePath.ts:157 (allocate)
- scenario: Resample a 12,000-vertex imported polyline with positive spacing and default keepCorners. Every line-only anchor is fixed, so the fallback computes negative free capacity and emits all 12,000 anchors. The documented spacing cap promises 10,000 and needs a defined policy for conflicts with mandatory anchors.
- evidence: read
- severity: low
- fix: packages/geom/src/paths/resamplePath.ts
- size: design
- cause: cap applies only to distributable anchors
- confidence: sure

## Resampling can turn a retained smooth anchor into a corner
- where: packages/geom/src/paths/resamplePath.ts:222 (fitPiece)
- scenario: Resample `M0 0 C10 0 20 0 30 0 C40 0 50 0 60 0` with count 3. The midpoint is sampled at the original smooth join. The two fits become lines and omit both handles there, so isAnchorSmooth returns false and the editor loses the original smooth-handle behavior.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/resamplePath.ts
- size: function
- cause: straight fit discards smooth-anchor handles
- confidence: sure

## A constrained cubic fit can move its control away from the least-squares solution
- where: packages/geom/src/paths/schneiderFit.ts:237 (heldAboveFloor)
- scenario: Fit [(0,0),(8,2),(10,0)] with start tangent (0,0), end tangent (-1,0), params [0,0.5,1] and passes 0. A positive end handle moves the midpoint left from x=5, farther from x=8. The constrained optimum has the end handle at the floor, but the fallback uses length 10/3, moving the midpoint to x=3.75.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/schneiderFit.ts
- size: function
- cause: infeasible unconstrained fit falls back to chord thirds
- confidence: sure

## Simplification can discard an interior corner spec at a repeated point
- where: packages/geom/src/paths/simplifyPath.ts:140 (fitStops)
- scenario: Simplify the open anchors (0,0), (10,0), (10,0), (10,10), with a positive corner spec only on the second copy of (10,0). Both coincident anchors are stops. The incoming fit copies the first copy's empty corner, the zero-length run is skipped, and the outgoing fit reuses the existing anchor without copying the second copy's corner. The resulting bend loses the specified corner.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/simplifyPath.ts
- size: function
- cause: skipped interior runs bypass corner carry
- confidence: sure

## Files read

packages/geom/src/paths/pathOrigin.ts
packages/geom/src/paths/pathStructure.ts
packages/geom/src/paths/pathToD.ts
packages/geom/src/paths/pointWelder.ts
packages/geom/src/paths/poiseHandles.ts
packages/geom/src/paths/puckerBloatPath.ts
packages/geom/src/paths/reachPath.ts
packages/geom/src/paths/repeatAlongPath.ts
packages/geom/src/paths/resamplePath.ts
packages/geom/src/paths/roughenPath.ts
packages/geom/src/paths/samePolygon.ts
packages/geom/src/paths/schneiderFit.ts
packages/geom/src/paths/segmentLength.ts
packages/geom/src/paths/segmentType.ts
packages/geom/src/paths/simplifyAnchors.ts
packages/geom/src/paths/simplifyPath.ts

<!-- done: 6 findings, files read: 16 -->
