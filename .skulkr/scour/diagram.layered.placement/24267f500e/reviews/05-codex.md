## Crossing counts miss intersections at interior sample points
- where: packages/diagram/src/layered/overlaps.ts:108 (crossing)
- scenario: Two straight wires of equal length cross perpendicularly at their midpoints, away from all ports. Sample 48 of 96 lands at the intersection on both wires, so every candidate segment pair rejects it as an endpoint and crossingPairs returns zero instead of one.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: sample endpoints treated as wire endpoints
- confidence: sure

## Box clearance checks can miss a wire passing through a box
- where: packages/diagram/src/layered/overlaps.ts:62 (wiresThroughBoxes)
- scenario: A 2,400-unit straight wire has 25 units between samples. A 20-unit-wide unrelated box centered between adjacent samples can straddle the wire without containing either sample, so the helper reports clearance. labelsInTheWay makes the same point-only test for a foreign wire crossing a label.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: point containment used for segment intersection
- confidence: sure

## Clearance helper recurses through cluster memberships the diagram builder ignores
- where: packages/diagram/src/layered/overlaps.ts:95 (membersOf)
- scenario: Declare cluster A containing node a and B, and cluster B containing node b and A. The builder's claimClusters drops the B-to-A membership and produces a diagram. Passing that data and its specs to wiresThroughBoxes follows A-to-B-to-A until the stack overflows. The helper should use the same settled membership, which also resolves a node claimed by two clusters.
- evidence: read
- severity: low
- fix:
- size: function
- cause: raw membership traversal bypasses cluster claims
- confidence: sure

## Horizontal waypoints stop short of a cluster widened by its minimum width
- where: packages/diagram/src/layered/reach.ts:37 (boxReach)
- scenario: In a rightward layout, a single-rank cluster with a wide heading can have a box wider than the rank band plus its insets. A separate long wire using that rank still begins and ends its straight run at the band plus the insets. The router can turn while it is still alongside the widened cluster and enter its box. rankedGaps budgets room for minWidth, but the waypoint reach never includes that extension.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layered/plan.ts
- size: function
- cause: waypoint reach omits minimum-width expansion
- confidence: likely

## Ranking scans every edge for every tree cut on an already optimal chain
- where: packages/diagram/src/layered/rank.ts:157 (simplex)
- scenario: A generated 10,000-stage dependency chain has a unique minimum-length ranking and every arc is tight. Its first simplex round still calls cutValue for all 9,999 tree arcs, with each call walking all 9,999 arcs. That is about 100 million arc visits before placing anything. On a tree every cut has only its one forward arc, so this common graph shape needs no cut search at all.
- evidence: read
- severity: low
- fix:
- size: line
- cause: full cut scan on components with no non-tree arcs
- confidence: sure

## Long-edge waypoints assume node moves that the tolerance suppresses
- where: packages/diagram/src/layered/plan.ts:175 (planPass)
- scenario: Lay out a long wire passing alongside a middle-rank node with a 4-unit nodeGap and a 10-unit move tolerance. If that node's authored position is 8 units closer to the wire than its planned slot, movesFrom leaves it there. The waypoint run still uses the cross coordinate computed against the planned slot and can run through the unmoved node. The same plan's level-route check uses the actual post-move boxes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: long routes use ideal slots instead of effective positions
- confidence: likely

## Files read

packages/diagram/src/layered/overlaps.ts
packages/diagram/src/layered/pins.ts
packages/diagram/src/layered/place.ts
packages/diagram/src/layered/places.ts
packages/diagram/src/layered/plan.ts
packages/diagram/src/layered/rank.ts
packages/diagram/src/layered/reach.ts
packages/diagram/src/layered/types.ts

<!-- done: 6 findings, files read: 8 -->
