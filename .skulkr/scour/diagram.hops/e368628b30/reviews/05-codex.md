## A hop is drawn on both legs of a connector that doubles back
- where: packages/diagram/src/hops/draw.ts:99 (withHops)
- scenario: Route (0,0) → (100,0) → (100,0.4) → (0,0.4) crosses an earlier route (50,-50) → (50,0.2) → (80,0.2). With a radius of 5, the hop on y=0 also passes the 0.5-unit route tolerance on y=0.4, so the return leg draws a second jump despite never crossing the earlier connector.
- evidence: read
- severity: low
- size: function
- cause: independent hop matching on every segment
- confidence: sure

## Undo loses the pending cleanup for a locked connector
- where: packages/diagram/src/hops/install.ts:114 (installHops pass)
- scenario: Lock an edge with a hop, turn line jumps off, then unlock it. The unlock clears its hop in that history entry and drops its stale ID. Undo the unlock to restore the lock and stored hop, then unlock again. The setting is still off and the stale set no longer contains the edge, so the hop keeps drawing after the second unlock.
- evidence: read
- severity: medium
- size: function
- cause: deferred writes are tracked outside history and survive invalidation
- confidence: sure

## Deleted deferred connectors are retried on every enabled edit
- where: packages/diagram/src/hops/install.ts:145 (installHops pass)
- scenario: Lock a crossing connector, change the jump radius, then delete the connector through deletion of its containing layer or a scene reload. Its ID remains in stale. With jumps on it is now absent from order, so edgeHops never emits it and write never prunes it. Each subsequent edit retries the missing ID and bypasses the early return for zero changed routes.
- evidence: read
- severity: low
- size: line
- cause: stale IDs are removed only for emitted hop entries
- confidence: sure

## A crossing at a bend of the lower connector gets no jump
- where: packages/diagram/src/hops/crossings.ts:127 (edgeHops)
- scenario: An earlier connector runs (0,-30) → (0,0) → (30,30), and a later connector runs (-40,0) → (40,0) with radius 5. The earlier route passes through the later route from one side to the other, well away from its connector ends, and the later route has room for the hop. Both lower segments are rejected because the intersection is at a segment endpoint, leaving the crossing unmarked.
- evidence: read
- severity: medium
- size: function
- cause: segment endpoint exclusion treats an internal bend as a connector end
- confidence: sure

## Grouped specs can put the jump on the connector drawn underneath
- where: packages/diagram/src/hops/specHops.ts:38 (createSpecHops)
- scenario: Give DiagramView crossing edges A and B in spec order group, B, A, with A parented to the group and B at the root. The spec pass puts the hop on A because it comes last in the array. The scene renders the group's subtree before B, so B actually draws last and is the one that should hop, as it would with installHops.
- evidence: read
- severity: medium
- size: design
- cause: spec array order differs from scene tree render order
- confidence: sure

## The spec pass ignores an edge’s custom router
- where: packages/diagram/src/hops/specHops.ts:19 (createSpecHops)
- scenario: Give a DiagramView edge a derivePath made by edgeDerivePath with a custom named router that bends the edge across another connector while the direct route misses it. The scene draws the custom route, but the spec pass uses its default router table and falls back to straight, so the crossing has no jump.
- evidence: read
- severity: medium
- size: function
- cause: default route options are reused for every spec
- confidence: sure

## Files read

packages/diagram/src/hops/crossings.ts
packages/diagram/src/hops/draw.ts
packages/diagram/src/hops/follower.ts
packages/diagram/src/hops/hops.bench.ts
packages/diagram/src/hops/hopsAction.ts
packages/diagram/src/hops/install.ts
packages/diagram/src/hops/sceneEdges.ts
packages/diagram/src/hops/specHops.ts
packages/diagram/src/hops/types.ts
packages/diagram/src/hops/useHops.ts

<!-- done: 6 findings, files read: 10 -->
