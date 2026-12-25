## A lanes label can fall back onto a stage
- where: packages/diagram/src/effect/lanesRoutes.ts:327 (routeWires)
- scenario: Give a wire between closely spaced stages a long decision-exit label. If the label overlaps a stage at every sampled position on both sides, the code returns the edge with its label intact. The scene then draws it at its ordinary default position, which can overlap the same stage. The lanes placement should preserve its stage clearance when the candidate search fails.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanesRoutes.ts
- size: function
- cause: unvalidated default placement after search failure
- confidence: sure

## Automatic lanes wire labels can cover cluster titles
- where: packages/diagram/src/effect/lanesRoutes.ts:297 (routeWires)
- scenario: Route a labeled decision exit past a titled cluster, with its midpoint label offset into the cluster title. Cluster box geometry influences the wire course, but its title never enters the label keep-out list, so the search can accept a candidate on top of the cluster title. Include the drawn title when choosing the label position.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanesRoutes.ts
- size: function
- cause: label keep-outs contain only stage ink and chart limits
- confidence: sure

## Lanes measures labels against bends the avoid router discards
- where: packages/diagram/src/effect/lanesRoutes.ts:306 (routeWires)
- scenario: Choose the supported `router: 'avoid'` option on a pipeline with a labeled decision exit and an intervening tall stage. The placement pass supplies the corridor waypoints as authored bends to the preview derivation and measures labels against that result. It then saves the bends as `routed`, which `edgeSpecs` discards under avoid routing. The drawn route can take a different path, invalidating the label clearance calculation.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lanesRoutes.ts, packages/diagram/src/dataEdges.ts
- size: design
- cause: preview treats layout bends as author waypoints
- confidence: sure

## Look route validity checks the primary port site even when the edge uses another site
- where: packages/diagram/src/effect/lookRoutes.ts:59 (wireEnds)
- scenario: A decision's second exit can attach to its top or bottom in the rack or lanes look. When routing picks the top alternative, saving the edit records the bottom primary point. A layout change can switch which site the edge uses without moving the primary point, and the waypoint edit then passes the endpoint check despite a moved connection.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/lookRoutes.ts, packages/diagram/src/effect/editorHandlers.ts
- size: design
- cause: port lookup ignores the route's selected attachment site
- confidence: sure

## Stage placement can move outside the view despite an available in-view position
- where: packages/diagram/src/effect/place.ts:26 (freeSpot)
- scenario: With view `{x:0,y:0,width:178,height:100}`, size `{width:80,height:52}`, and an existing box `{x:0,y:24,width:50,height:52}`, the only valid in-view origin is `(74,24)`. The scan samples x from 24 through 72 in steps of eight, then returns the right-of-box fallback. In this example that fallback happens to fit too, but adding another box to the right outside the viewport makes the fallback place the stage outside even though `(74,24)` still fits.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/place.ts
- size: function
- cause: fixed-step scan skips feasible boundary positions
- confidence: sure

## A decision with two wires on one output collapses into a false choice
- where: packages/diagram/src/effect/mainChain.ts:73 (skipDecisions)
- scenario: Wire a decision's Yes output to both the next stage and a later stage while its No output is unwired. Both Yes connections can be valid fan-out. Rack collapses the decision and draws a skip arc, implying the two destinations are mutually exclusive instead of showing that both wires carry the same exit.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/mainChain.ts
- size: line
- cause: counts outgoing wires without distinguishing exit ports
- confidence: sure

## Collapsed rack exits can be colored as the decision input
- where: packages/diagram/src/effect/rack.ts:118 (rackWires)
- scenario: A decision reads a number and sends strings to the next and later stages, all with matching declared ports on the wires. A caller supplies different colors for numbers and strings. Both collapsed edges use the number color from the entering wire, even though the decision exits represented by those edges carry strings and use the string color before collapse.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/rack.ts
- size: line
- cause: synthesized exit style uses ingress type
- confidence: sure

## Rack can advertise a different chain from the one the layout draws
- where: packages/diagram/src/effect/rack.ts:190 (rack)
- scenario: Build an explicit chain by concatenating two path segments sharing their join stage, producing `['src','blur','blur','out']`. Chain layout takes the first occurrence of each node, while rack returns two order items for blur and uses its last occurrence when deciding which ports and links are on the chain.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/rack.ts
- size: line
- cause: rack keeps repeated chain IDs that layout deduplicates
- confidence: sure

## Collapsing a rack decision can duplicate a direct wire's scene ID
- where: packages/diagram/src/effect/rack.ts:117 (rackWires)
- scenario: A feeds a decision whose through exit feeds B's many-input port and whose other exit skips to a later stage. A also feeds that same B input directly on an ID-less wire. The through replacement has the same endpoints and label as the direct wire, so they get the same generated edge ID and cannot be represented as distinct scene edges.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/rack.ts
- size: function
- cause: synthetic through edges lack a distinct identity
- confidence: sure

## A long straight pipeline can overflow the main-chain walk's call stack
- where: packages/diagram/src/effect/mainChain.ts:33 (mainChain)
- scenario: Take the long generated chain used to exercise the runner's ordering, with 12,000 stages, and pass it to rack or lanes. Starting at the first stage recursively descends all the way to the sink before building any result. Typical browser and Node stacks cannot hold that many calls, so the look can throw instead of laying out the chain.
- evidence: read
- severity: low
- fix: packages/diagram/src/effect/mainChain.ts
- size: function
- cause: recursive traversal depth scales with chain length
- confidence: likely

## Parallel ID-less wires with the same ends collide in the node graph
- where: packages/diagram/src/effect/nodeGraph.ts:32 (nodeGraph)
- scenario: Append the same ID-less image connection twice while authoring a pipeline. The drawing path deliberately retains wires with existing endpoints so it can show validation problems, but the two edges get the same fallback scene ID. The scene and its edge-style lookup cannot present the two wire records independently.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/draw.ts, packages/diagram/src/effect/editorMapping.ts
- size: design
- cause: fallback edge IDs encode endpoints and labels without per-wire identity
- confidence: sure

## Files read

packages/diagram/src/effect/lanesFixture.ts
packages/diagram/src/effect/lanesRoutes.ts
packages/diagram/src/effect/lookRoutes.ts
packages/diagram/src/effect/looks.ts
packages/diagram/src/effect/mainChain.ts
packages/diagram/src/effect/nodeGraph.ts
packages/diagram/src/effect/place.ts
packages/diagram/src/effect/rack.ts

<!-- done: 11 findings, files read: 8 -->
