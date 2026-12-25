## A crossing at a sampled vertex disappears from the crossing count
- where: packages/diagram/src/layered/overlaps.ts:107 (crossing)
- scenario: Two equal-length straight wires cross at their midpoints in a symmetric X. Both midpoints are sample 48 of 96. Every segment pair touching the intersection reports it at an endpoint and is rejected, so the pair contributes zero instead of one.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layered/overlaps.ts
- size: function
- cause: sample vertices treated as wire endpoints
- confidence: sure

## A wire can cross an entire obstacle between samples
- where: packages/diagram/src/layered/overlaps.ts:62 (wiresThroughBoxes)
- scenario: A straight 960-unit wire sampled every 10 units crosses a 6-unit-wide node centered midway between two samples. Both samples miss its box, so the wire is omitted. The same point-only test in labelsInTheWay misses a narrow label between samples of a longer wire.
- evidence: read
- severity: low
- fix: packages/diagram/src/layered/overlaps.ts
- size: function
- cause: point-in-box checks omit the segments between samples
- confidence: sure

## Raw cyclic cluster claims crash the wire obstacle checker
- where: packages/diagram/src/layered/overlaps.ts:96 (membersOf)
- scenario: Cluster A declares a node and cluster B as members, and B declares a second node and A. claimClusters drops the back-reference and the diagram can build. The checker walks the original declarations through A → B → A until the stack overflows. The same mismatch makes an edge endpoint count as inside both clusters when two clusters claim it but only the first claim is accepted.
- evidence: read
- severity: low
- fix: packages/diagram/src/layered/overlaps.ts
- size: function
- cause: checker bypasses resolved cluster membership
- confidence: sure

## Subsequent placement passes drop the author's waypoint seeds
- where: packages/diagram/src/layered/plan.ts:94 (routed)
- scenario: Use seeded layout with a cluster and two adjacent real ranks. Give one edge a label so the gap gains a label row. Give another edge across the same gap two authored waypoints. Expand deliberately keeps that second edge's hop through the label row and uses its waypoint pair for the placeholder's initial order. If the first pass moves a node, routed strips the authored pair on the next pass because authored edges have no chain entry in plan.waypoints. The placeholder is then seeded between the endpoints, so it can switch sides of the label or another wire even though the authored route stays in place.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layered/plan.ts
- size: line
- cause: pass reseeding overwrites authored route input
- confidence: sure

## Horizontal waypoint clearance omits cluster minimum width
- where: packages/diagram/src/layered/reach.ts:35 (boxReach)
- scenario: In a rightward layout, a wire bypasses a cluster whose single 40-unit-wide member is in an intermediate rank. With zero inset and a 160-unit cluster minimum width, its box extends 60 units past each side of the member. The rank gaps reserve space for the extra width, but the bypass waypoints stay at the rank band edges, so a turn from an endpoint on the cluster's cross-axis span can enter the widened box before reaching the bypass column.
- evidence: read
- severity: medium
- fix: packages/diagram/src/layered/plan.ts, packages/diagram/src/chainClusters.ts
- size: design
- cause: waypoint reach includes insets only
- confidence: likely

## Ranking scans every arc for every edge of an already optimal tree
- where: packages/diagram/src/layered/rank.ts:157 (simplex)
- scenario: A generated dependency diagram with 20,000 nodes in one directed tree has every arc tight after the longest-path pass and no possible pivot. The simplex still scans all 19,999 arcs for each of the 19,999 tree arcs to determine that every cut is positive, making roughly 400 million arc visits in a synchronous layout pass.
- evidence: read
- severity: low
- fix: packages/diagram/src/layered/rank.ts
- size: function
- cause: cut weights recomputed with full arc scans on a tree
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
