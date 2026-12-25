## Crossing counter misses intersections at interior sample points
- where: packages/diagram/src/layered/overlaps.ts:107 (crossing)
- scenario: Two straight wires form a symmetric X with the crossing halfway along both paths → sample 48 of 96 lands at the intersection on both wires, and every touching segment pair is rejected because the hit is at a segment endpoint. The pair should count once.
- evidence: read
- severity: low
- size: function
- cause: sample segment endpoints treated as wire endpoints
- confidence: sure

## Box overlap checks miss crossings between samples
- where: packages/diagram/src/layered/overlaps.ts:62 (wiresThroughBoxes)
- scenario: A straight 2,400-unit wire crosses a 20-unit node centered midway between two consecutive samples → samples are 25 units apart so neither enters the node and the helper reports a clear route. The same failure applies to a label between samples in labelsInTheWay.
- evidence: read
- severity: low
- size: function
- cause: point containment used in place of segment intersection
- confidence: sure

## Raw cluster membership can crash the wire overlap checker
- where: packages/diagram/src/layered/overlaps.ts:95 (membersOf)
- scenario: Build a diagram declaring cluster G with members A and G. The diagram builder ignores self-membership and can draw G around A, but checking those specs with wiresThroughBoxes recurses from G to itself until the stack overflows. Raw duplicate claims likewise exempt edges from obstacles that the built diagram treats as unrelated.
- evidence: read
- severity: low
- size: function
- cause: overlap checker bypasses the diagram's cluster membership resolution
- confidence: sure

## Crossed placeholder runs hide conflicts with later hops
- where: packages/diagram/src/layered/place.ts:133 (markConflicts)
- scenario: In two adjacent rows, let two placeholder-to-placeholder hops go from upper indices 3 and 1 to lower indices 0 and 1, and let a real-node hop go from upper index 2 to lower index 2. Seeded routes can supply exactly this order. The real hop crosses the first placeholder run, but resetting k0 from 3 to 1 lets it pass the conflict check for the last lower node. The crossing should disqualify it from alignment.
- evidence: read
- severity: low
- size: function
- cause: conflict scan assumes placeholder runs do not cross
- confidence: sure

## Layered layout consumes one-shot pin iterables before placing nodes
- where: packages/diagram/src/layered/plan.ts:74 (layeredPlan)
- scenario: Pass a generator yielding A as LayoutOptions.pin in a seeded layout with no clusters, and use a graph where A must shift in the unpinned layout. The fast-path check consumes the generator in pinnedSet, so planPass sees no pins and can return a move for A. Clustered layouts also reread the same iterable on successive passes. The yielded IDs should remain pinned throughout the call.
- evidence: read
- severity: medium
- size: function
- cause: repeated enumeration of a caller-owned iterable
- confidence: sure

## A settling pass drops authored waypoint seeds
- where: packages/diagram/src/layered/plan.ts:93 (routed)
- scenario: In a clustered seeded layout, place two parallel edges between adjacent real ranks. One has an automatic label that inserts an intermediate row, and the other has an authored two-point route crossing the row off center. expand uses the authored points to seed its placeholder in the first pass, but emits no chain for that edge. Once a node move triggers another pass, routed strips the authored points and the placeholder is seeded between the endpoint centers, potentially on the opposite side of the label. Subsequent passes should continue to see the authored route.
- evidence: read
- severity: medium
- size: line
- cause: authored edges treated as replaceable layout seeds
- confidence: sure

## Level routing publishes replacement routes for authored edges
- where: packages/diagram/src/layered/plan.ts:201 (planPass)
- scenario: Pin two side-by-side endpoints of an authored edge, with an unrelated node between them. If the outside detour is clear, levelRoutes supplies its own waypoints and planPass publishes them even though the graph edge says layout leaves its route alone. Public layeredPlan callers applying the returned route get a replacement for the author's route.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layered/level.ts
- size: line
- cause: level-route fallback bypasses authored route exclusion
- confidence: sure

## Horizontal route waypoints ignore cluster minimum width
- where: packages/diagram/src/layered/reach.ts:35 (boxReach)
- scenario: In a rightward layout, a 40-unit-wide rank contains a cluster with 10-unit left and right insets and a 160-unit minWidth. Its actual box extends 60 units beyond each side of the rank, but a wire crossing alongside it enters and leaves the rank only 10 units out. Turns can start within the box's x span even though rankedGaps reserved room for its full width.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layered/plan.ts
- size: design
- cause: waypoint clearance inferred from insets without the placed cluster geometry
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

<!-- done: 8 findings, files read: 8 -->
