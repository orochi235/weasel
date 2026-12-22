## A movable cluster can cause a feasible pin to be dropped
- where: packages/diagram/src/layered/across.ts:206 (jump)
- scenario: In one rank, two width-20 pins at cross positions 0 and 60 surround a free width-80 cluster column centered at 40 and spanning two ranks. With gap 10, the forward sweep pushes the column to 30 and the reverse sweep pulls it to -30. It still hits the first pin. The fallback leaves the column frozen because it spans ranks, so the caller rejects the second pin even though moving the entire column to cross position 90 clears both pins and its otherwise empty second rank.
- evidence: read
- severity: medium
- size: function
- cause: fallback excludes movable columns spanning ranks
- confidence: sure

## Pin clearance uses a smaller cluster box than the one drawn
- where: packages/diagram/src/layered/across.ts:176 (spanOf)
- scenario: In a down layout, a cluster member occupies x=0..40 and has a right margin of 24. The cluster has zero inset. A same-rank outsider pinned at x=50 with nodeGap 10 passes the column clearance check because the column ends at x=40. The rendered cluster ends at x=64 because clusterDerivePose grows its members by their margins. The outsider overlaps the cluster even though the solver could move an unpinned column or reject conflicting pins.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layered/clusterSpans.ts
- size: function
- cause: raw member bounds used for cluster clearance
- confidence: sure

## A level-edge detour can cross a node on its way out
- where: packages/diagram/src/layered/level.ts:146 (around)
- scenario: In a down layout, pin 80×30 nodes A, M and B at (0,0), (200,0) and (400,0), with an edge from A to B. Add a pinned 80×140 node at (0,50) and use rankGap 96. M triggers the detour. The lower node clips its depth to y=40 in this arrangement, which is clear. Now make M 100 high while keeping the same positions. M extends the detour's edge to y=100 and the lower node extends it to y=190. The planned segment from A's south port (40,30) to (40,238) passes through the lower node. The horizontal leg clears the obstacles, but the route needs clear entry and exit legs too.
- evidence: read
- severity: medium
- size: design
- cause: obstacle avoidance checks only the transverse leg
- confidence: sure

## A level-edge detour treats the bounding rectangle of the direct segment as occupied
- where: packages/diagram/src/layered/level.ts:126 (between)
- scenario: With down direction, 80×30 pinned endpoints at (0,0) and (400,20) have overlapping rank extents. Their facing ports are (80,15) and (400,35). An obstacle at x=100..140 and y=29..34 intersects the tested rectangle, so the planner sends the edge around all three nodes. The direct segment at those x coordinates is at y=16.25..18.75 and clears the obstacle.
- evidence: read
- severity: low
- size: function
- cause: independent axis overlap in place of a segment intersection
- confidence: sure

## Reordering edges can change which edge is reversed with node order fixed
- where: packages/diagram/src/layered/cycles.ts:18 (backEdges)
- scenario: Keep nodes in order A, B, C and give A edges to both B and C, with B→C and C→B forming a cycle. Visiting A→B first marks C→B as the back edge. Putting A→C first in the edge list marks B→C instead, reversing the relative ranks of B and C. The function documents that the choice depends only on node order, so a caller rebuilding the same graph with a different edge enumeration cannot rely on that guarantee.
- evidence: read
- severity: low
- size: function
- cause: adjacency iteration follows edge insertion order
- confidence: sure

## Files read

packages/diagram/src/layered/across.ts
packages/diagram/src/layered/bands.ts
packages/diagram/src/layered/cloudFixture.ts
packages/diagram/src/layered/clusterSpans.ts
packages/diagram/src/layered/cycles.ts
packages/diagram/src/layered/expand.ts
packages/diagram/src/layered/fixtures.ts
packages/diagram/src/layered/inward.ts
packages/diagram/src/layered/level.ts
packages/diagram/src/layered/order.ts

<!-- done: 5 findings, files read: 10 -->
