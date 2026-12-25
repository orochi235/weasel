## Lane wire labels can overlap cluster titles
- where: packages/diagram/src/effect/lanesRoutes.ts:297 (routeWires)
- scenario: Route a labeled decision exit near the top of a titled cluster it enters. The wire may enter that cluster, and the label search can choose a box across the title because the keep-out list includes stage ink and chart boundaries but omits cluster title specs.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: cluster titles omitted from label obstacles
- confidence: likely

## Lane label fallback restores a placement that can cover a stage
- where: packages/diagram/src/effect/lanesRoutes.ts:327 (routeWires)
- scenario: Give a short wire between nearby stages a long decision exit label. When every candidate position overlaps a stage or falls outside the lanes, both searches fail and the edge keeps its label with the default midpoint placement, which can cover the stages.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: failed collision search falls back to unchecked placement
- confidence: sure

## A saved bend can change a wire's endpoint while passing the endpoint check
- where: packages/diagram/src/effect/lookRoutes.ts:60 (wireEnds)
- scenario: Draw a bend on a lanes decision output with alternate port sites so it approaches the decision from a different side. The edge resolver chooses the rendered site using the waypoints. The saved endpoint check reads the primary port anchor through portOf on both builds, so it accepts the route even when its rendered endpoint moves to a different site.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/editorHandlers.ts
- size: design
- cause: endpoint validation uses primary anchors instead of resolved sites
- confidence: sure

## The rack can merge a collapsed decision exit with a direct wire
- where: packages/diagram/src/effect/rack.ts:118 (rackWires)
- scenario: Add an id-less direct src.out → blur.in wire to the skip fixture and make blur.in accept multiple wires. The longest path still goes through q, so rack collapses q. The synthetic through edge and the independent direct edge both become unlabeled src.out → blur.in edges with the same generated ID. diagramScene keeps one edge, and the rack associates that shared ID with q's through exit, so the direct wire cannot be represented independently.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: collapsed through edge has no separate identity
- confidence: sure

## Adding a stage can miss the only free space in view
- where: packages/diagram/src/effect/place.ts:27 (freeSpot)
- scenario: With a 108 by 88 view at the origin and existing 40 by 40 boxes at (-21, 24) and (200, 24), a new 40 by 40 box fits at y=24 and x=43 through 44 with the required clearance. The scan tries x=24, 32 and 40 and misses the strip. The fallback places the stage at x=264, outside the view.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: discrete scan skips valid intervals between grid points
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

<!-- done: 5 findings, files read: 8 -->
