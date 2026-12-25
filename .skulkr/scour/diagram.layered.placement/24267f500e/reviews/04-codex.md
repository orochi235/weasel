## Settled routes can use a position omitted from the returned moves
- where: packages/diagram/src/layered/plan.ts:82 (layeredPlan)
- scenario: With clusters or multiple pins and a positive tolerance, a node can move away on one settling pass and return within tolerance of its original position on a later pass. The final tolerance filter drops that accumulated move while the last pass's level ports and detours were computed with the node at the intermediate layout's final coordinate. A narrow clearance or a level edge near the overlap threshold can therefore give a different routing decision than the returned node positions warrant.
- evidence: read
- severity: low
- fix: packages/diagram/src/layout.ts
- size: function
- cause: final movement filtering happens after route computation
- confidence: likely

## Long-edge routes ignore movable obstacles retained by the layout tolerance
- where: packages/diagram/src/layered/plan.ts:163 (planPass)
- scenario: In a three-rank diagram with A→B→C and A→C, leave B partly in the placeholder lane and set a layout tolerance larger than the sideways correction for B. The move map leaves B in place, but the A→C waypoints still claim clearance through B's rank using its proposed slot. The route should account for the box that actually remains there, as the level routing path already does.
- evidence: read
- severity: medium
- size: function
- cause: spanning routes use proposed slots while moves honor tolerance
- confidence: sure

## Horizontal layouts turn wires before clearing a minimum-width cluster box
- where: packages/diagram/src/layered/reach.ts:34 (boxReach)
- scenario: In a rightward layout, a wire traverses the rank of an unrelated single-node cluster. Give the cluster a 60-unit-wide member, 10-unit horizontal insets and a minimum width of 200. The layout gaps reserve the extra 60 units on each side, but the wire's entry and exit waypoints extend only 10 units past the band. A wire changing its cross coordinate between ranks can consequently enter the expanded box while turning toward its clear lane. Its waypoints should extend to the actual box edges.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layered/plan.ts
- size: function
- cause: reach sums insets without accounting for minimum width
- confidence: sure

## Crossing detection misses a crossing at an interior sample point
- where: packages/diagram/src/layered/overlaps.ts:107 (crossing)
- scenario: Two equally long straight diagonal wires form a symmetric X with distinct endpoints. They intersect at both wires' midpoints, which are sampled at index 48. Each segment pair touching that crossing has an endpoint there and fails the strict interior test, so crossingPairs returns zero instead of one.
- evidence: read
- severity: low
- size: function
- cause: sample boundaries are treated as wire endpoints
- confidence: sure

## Nearby ports are mistaken for a shared port in crossing counts
- where: packages/diagram/src/layered/overlaps.ts:123 (crossingPairs)
- scenario: Two wires leave separate ports one unit apart and cross one unit downstream as they fan toward their destinations. The endpoint proximity test treats the two ports as shared, then discards the nearby interior crossing. The two wires should count as a crossing pair because they use different ports and meet after leaving them.
- evidence: read
- severity: low
- size: function
- cause: geometric proximity substitutes for endpoint identity and suppresses interior intersections
- confidence: sure

## Box checks miss wires that traverse obstacles between samples
- where: packages/diagram/src/layered/overlaps.ts:62 (wiresThroughBoxes)
- scenario: A straight 2,880-unit wire has samples 30 units apart. Place an unrelated 20-unit-wide node across the wire centered between consecutive samples. The wire crosses the box's interior, but the helper reports no hit. The same point-only check in labelsInTheWay misses a foreign wire through a narrow label.
- evidence: read
- severity: low
- size: function
- cause: box intersection tests inspect sampled points rather than the segments joining them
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

<!-- done: 6 findings, files read: 8 -->
