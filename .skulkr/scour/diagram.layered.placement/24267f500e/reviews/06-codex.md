## Wires crossing at a sample point are omitted from the crossing count
- where: packages/diagram/src/layered/overlaps.ts:108 (crossing)
- scenario: Two straight diagonal wires cross at their midpoints, for example from (0, 0) to (100, 100) and from (0, 100) to (100, 0). Both midpoint samples are at index 48 of 96. Every segment pair that meets there has an endpoint at the intersection, so crossingPairs returns zero instead of one.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: segment endpoints excluded before checking shared wire endpoints
- confidence: sure

## A long wire can pass through a small box between samples
- where: packages/diagram/src/layered/overlaps.ts:58 (wiresThroughBoxes)
- scenario: A 960-unit horizontal routed line passes through an unrelated 8-unit-wide box running from x=501 to x=509, with the line vertically centered in the box. Samples land at x=500 and x=510 and the obstacle check reports no wire through the box. The same sampling gap lets labelsInTheWay miss a narrow label cut by another wire.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: point containment used for segment intersection
- confidence: sure

## Horizontal routes can start turning before clearing a minimum-width cluster
- where: packages/diagram/src/layered/reach.ts:35 (boxReach)
- scenario: In a left-to-right layout, put a 40-unit-wide node in a zero-inset cluster with minWidth 200, in the middle rank of A → B → C. Give A → C a bypass edge with its placeholder beside the cluster and its endpoints toward the cluster's cross-axis position. The cluster extends 80 units before and after B's band. rankedGaps reserves that room, but boxReach returns zero at both ends, so planPass puts the bend points at the band edges. The approach or departure can enter the widened box while turning toward the bypass lane.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layered/plan.ts
- size: function
- cause: route clearance uses insets alone
- confidence: likely

## The overlap checker recurses through cluster cycles that diagram construction resolves
- where: packages/diagram/src/layered/overlaps.ts:98 (membersOf)
- scenario: Give diagramScene clusters G and H, with G declaring H and a real node as members and H declaring G. The cluster normalization exercised by clusterTree.pbt.test.ts resolves cyclic declarations before building boxes. Pass the same input data and the resulting specs to wiresThroughBoxes as layered.test.ts does for its fixtures. The checker reads raw members, follows G → H → G indefinitely, and throws a stack overflow instead of checking the rendered diagram.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: raw membership traversal bypasses normalized cluster ownership
- confidence: sure

## Files read

packages/diagram/src/layered/overlaps.ts
packages/diagram/src/layered/pins.ts
packages/diagram/src/layered/place.ts
packages/diagram/src/layered/places.ts
packages/diagram/src/layered/plan.ts
packages/diagram/src/layered/rank.ts
packages/diagram/src/layered/reach.ts
packages/diagram/src/layered/types.ts

<!-- done: 4 findings, files read: 8 -->
