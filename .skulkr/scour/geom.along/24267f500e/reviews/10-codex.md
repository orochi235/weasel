## The closing edge and a post-close segment share an anchor index at different lengths
- where: packages/geom/src/along/lengthTable.ts:255 (anchorBreakpoints)
- scenario: Build the path from the existing post-Z test, `M0 0 L10 0 L10 10 Z L20 20`. At the exact end of the triangle, `anchorAtLength` returns 3, yet `lengthAtAnchor(table, 3)` returns the end of the subsequent diagonal. The two stations are roughly 28 units apart. The synthetic closing endpoint and authored anchor 3 need distinct representations so querying the authored anchor does not lose its location and the closing-edge station can round-trip.
- evidence: read
- severity: medium
- fix: packages/geom/src/along/pathTable.ts
- size: design
- cause: synthetic closing anchor collides with the next authored index
- confidence: sure

## Anchor and curve queries disagree on the segment count of a closed zero-length line
- where: packages/geom/src/along/lengthTable.ts:259 (anchorBreakpoints)
- scenario: Build `M0 0 L0 0 Z` with `pathLengthTable`. The duplicate endpoint is popped and retained as `closeAnchor: 1`, but the record for its zero-length segment is lost because the run now has one point and no curve controls. `runSegments(table, 0)` returns 0 while `table.segments` returns 1. A caller iterating the authored line and a caller iterating curve positions disagree about whether the line has a segment.
- evidence: read
- severity: low
- fix: packages/geom/src/along/pathTable.ts
- size: function
- cause: dropped endpoint is counted in anchor numbering but not segment numbering
- confidence: sure

## A length query just past a cusp returns the heading before the reversal
- where: packages/geom/src/along/positions.ts:62 (cuspTangent)
- scenario: Build `M0 0 Q100 0 0 0`. The curve reaches its reversal at length 50. At length `50 + 1e-8`, the curve is returning in the negative x direction, but `pointAtLength` returns the positive x tangent. The query is ordered after the same stationary length that `lengthAtCurve` returns, yet the tolerance applies the arriving direction on both sides.
- evidence: read
- severity: low
- fix:
- size: function
- cause: symmetric cusp tolerance overrides the solved side of the station
- confidence: sure

## Shrinking a long-lived BVH retains storage for its largest past population
- where: packages/geom/src/bvh/bvh.ts:124 (BvhImpl.remove)
- scenario: A wide scene container adds many bounded children, then removes almost all of them through `WideChildren.drop` while the container remains alive. The shrink-triggered `rebuild` resets topology but retains the node and item buffer capacities and the historical item high-water index. Memory remains proportional to the former population, and later full rebuilds still scan that many item slots even with only a few live children.
- evidence: read
- severity: medium
- fix: packages/geom/src/bvh/bvhTree.ts
- size: design
- cause: shrink rebuild resets topology without compacting backing storage
- confidence: sure

## Files read

packages/geom/src/3d/along3.ts
packages/geom/src/3d/index.ts
packages/geom/src/3d/mat4.ts
packages/geom/src/3d/portCurve3.ts
packages/geom/src/3d/ray3.ts
packages/geom/src/3d/vec3.ts
packages/geom/src/affine.ts
packages/geom/src/affineFit.ts
packages/geom/src/along/along.bench.ts
packages/geom/src/along/arcLookup.ts
packages/geom/src/along/bezier.ts
packages/geom/src/along/curvePosition.ts
packages/geom/src/along/lengthTable.ts
packages/geom/src/along/pathTable.ts
packages/geom/src/along/positions.ts
packages/geom/src/angle.ts
packages/geom/src/box.ts
packages/geom/src/bvh/bvh.ts
packages/geom/src/bvh/bvhQuery.ts

<!-- done: 4 findings, files read: 19 -->
