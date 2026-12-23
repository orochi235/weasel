## Bend corner joins misclassify both outside miters and inside crossings
- where: packages/geom/src/paths/bendWarp.ts:176 (joinPieces)
- scenario: Bend a horizontal strip along an east-then-south right-angle spine. At the outer edge the intersection is forward of the incoming endpoint and backward of the outgoing start, so a > 0 and b < 0. The code bridges the gap diagonally instead of drawing the miter. On the inner edge a < 0 and b > 0, so it also bridges instead of trimming the crossing.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: outgoing intersection parameter uses the opposite sign from the branch tests
- confidence: sure

## Bend fits across a spine break when a shape anchor lands on it
- where: packages/geom/src/paths/bendWarp.ts:121 (cutsOf)
- scenario: Bend an open polyline with x coordinates 0, 50, 100 and y coordinates 0, 0, 10 along an east-then-south spine with two equal legs. The middle shape anchor is off the baseline and lands exactly at the corner station. Both segments sample the same station frame at the anchor, even though their one-sided warped endpoints are distinct. One fit consequently runs across the jump over its last or first sample interval instead of joining two separately warped legs.
- evidence: read
- severity: medium
- fix: packages/geom/src/paths/bendAlongPath.ts
- size: design
- cause: spine breaks at segment endpoints are discarded
- confidence: sure

## A cubic can cross a spine break twice between samples and miss both cuts
- where: packages/geom/src/paths/bendWarp.ts:116 (cutsOf)
- scenario: In natural fit with tolerance 20, bend a horizontal cubic whose x coordinates are 0, 100, 100, 20 along a spine that turns at station 77.65. This cubic gets four uniform intervals. Its x is 77.5 at t = 0.5 and 64.6875 at t = 0.75, but exceeds 77.65 near t = 0.53. With the cubic off the baseline, the fit entirely misses the excursion onto the other side of the spine corner and both joins. For example, add a second contour 120 units below that cubic to put the default baseline 60 units from it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: station crossings are bracketed by samples without splitting at x extrema
- confidence: sure

## Two far probes can make a contour grow inward
- where: packages/geom/src/paths/contourSides.ts:95 (filledSideAt)
- scenario: Grow two disjoint rectangles under the nonzero rule. Let the first start with an eastward edge from (0, 0) to (100, 0) and extend down to y = 0.0005. Place the second over x = 40 to 60 and y = -0.02 to -0.0005. At the midpoint of the first edge, distances 0.01 and 0.001 both find fill only in the other rectangle above the edge. The routine returns that side before the probe at 0.0001 could find the actual interior below the edge. The first contour is then offset toward its own fill.
- evidence: read
- severity: low
- fix:
- size: function
- cause: two agreeing coarse probes end the search before the local boundary is resolved
- confidence: sure

## Files read

packages/geom/src/paths/arcRun.ts
packages/geom/src/paths/bendAlongPath.ts
packages/geom/src/paths/bendSegment.ts
packages/geom/src/paths/bendWarp.ts
packages/geom/src/paths/bounds.ts
packages/geom/src/paths/boundsOfPaths.ts
packages/geom/src/paths/boxPairs.ts
packages/geom/src/paths/builder.ts
packages/geom/src/paths/compose.ts
packages/geom/src/paths/contourSamples.ts
packages/geom/src/paths/contourSides.ts
packages/geom/src/paths/cornerCarry.ts
packages/geom/src/paths/cornerOffset.ts
packages/geom/src/paths/cornerRestore.ts
packages/geom/src/paths/cornerSegments.ts

<!-- done: 4 findings, files read: 15 -->
