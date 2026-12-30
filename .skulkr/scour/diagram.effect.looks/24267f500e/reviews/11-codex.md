## A stage's feedback wire can be drawn through its own body
- where: packages/diagram/src/effect/lanesRoutes.ts:285 (routeWires)
- scenario: Draw a lanes pipeline with a rectangular stage that feeds its own input from its output, with both ports in the same type lane. With the supported straight router, the look supplies no waypoints and the edge runs directly from the stage's right edge to its left edge through the rows. The generic self-loop detour is only used when at least one port is unnamed, and both effect ports are named.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanesRoutes.ts
- size: function
- cause: same-stage wires excluded from corridor routing
- confidence: sure

## A manual route cannot restore a label the automatic route dropped
- where: packages/diagram/src/effect/lookRoutes.ts:95 (applyLookRoutes)
- scenario: Give a lanes wire a label with no clear placement on its automatic path, then add waypoints that take it through an open part of the chart. The lanes look already removed the label from its returned edge, so re-running placement with the manual path silently skips that edge even though the new path has room.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanes.ts, packages/diagram/src/effect/lanesRoutes.ts
- size: design
- cause: suppression discards the source label before rerouting
- confidence: sure

## Lanes places automatic labels outside the chart's left and right edges
- where: packages/diagram/src/effect/lanesRoutes.ts:327 (placeLaneLabels)
- scenario: Drag a labeled lanes wire so its middle segment runs vertically well to the right of the chart while remaining between the first and last lane edges. The relabeling pass accepts the midpoint label entirely beyond the right edge because the only chart bounds added to the obstacles are above and below the lanes. It can also accept a label extending beyond the left edge.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/lanesRoutes.ts
- size: function
- cause: horizontal chart bounds omitted from label placement
- confidence: sure

## Rack collapses a decision even when its input receives the wrong type
- where: packages/diagram/src/effect/mainChain.ts:127 (skipDecisions)
- scenario: Connect an image output to the sole mask input of a decision whose two exits send images to later image inputs. In rack, the decision collapses because the comparison uses the entering wire's source type and both exit source types, all image. The mask input and the actual location of the mismatch disappear, even though the synthetic edges inherit the problem flag.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/mainChain.ts
- size: function
- cause: collapse checks source types without validating the decision inlet
- confidence: sure

## Two collapsed decisions can give the same synthetic inlet conflicting types
- where: packages/diagram/src/effect/rack.ts:181 (portsOf)
- scenario: On the chain A → Q1 → B → Q2 → C → T, make Q1's skip land on T's image input and Q2's skip land on T's mask input. B can convert image to mask, so both decisions meet the collapse checks. Both arcs then terminate on T's single ~skip-in port, which takes the image type from the first arc. The mask arc is shown entering the same image port and the actual separate inlets are no longer distinguishable.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/rack.ts
- size: design
- cause: one synthetic inlet per stage instead of per distinct destination port
- confidence: sure

## Collapsing a decision drops the authored label on its entering wire
- where: packages/diagram/src/effect/rack.ts:111 (rackWires)
- scenario: Label the wire into an otherwise collapsible decision, leaving its through wire unlabeled. Rack removes the entering wire and creates a replacement through wire with only the through exit's explicit label. The incoming label is visible with collapse disabled and vanishes when collapse is enabled, even though the through edge starts on the same source port and represents that connection.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/rack.ts
- size: function
- cause: collapse reads only exit labels
- confidence: sure

## A tapped rack wire still crosses a tall stage on the main line
- where: packages/diagram/src/effect/rack.ts:145 (tapped)
- scenario: Lay out A → B → C with equally short A and C and a tall B with many parameter rows. Also connect A's main output to a separate side input on C. The tap moves the endpoints to the side but supplies no clearance waypoints. The chain layout supplies waypoints only for edges to hanging stages. With the default Bézier, equal-height endpoints separated by distance d reach only 0.3d below those endpoints at midspan. B can grow taller than that without moving the endpoint ports farther apart horizontally, so the tap crosses B's rows.
- evidence: read
- severity: medium
- fix: packages/diagram/src/chainRoutes.ts
- size: design
- cause: port relocation without obstacle clearance
- confidence: sure

## Crossing the loop search budget makes a linear main chain quadratic
- where: packages/diagram/src/effect/mainChain.ts:69 (mainChain)
- scenario: Extend the repository's 15,000-stage linear-chain test fixture to 25,000 stages. Once the initial descent consumes the walk budget, every frame scans its entire returned suffix with holds, even though the graph is acyclic. The descent and unwind should do linear path work in this case, but the unwind alone visits about 312 million path entries.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/mainChain.ts
- size: function
- cause: loop-budget exhaustion triggers full membership scans even on acyclic paths
- confidence: sure

## Files read

packages/diagram/src/effect/lanesRoutes.ts
packages/diagram/src/effect/lookRoutes.ts
packages/diagram/src/effect/looks.ts
packages/diagram/src/effect/mainChain.ts
packages/diagram/src/effect/nodeGraph.ts
packages/diagram/src/effect/place.ts
packages/diagram/src/effect/rack.ts

<!-- done: 8 findings, files read: 7 -->
