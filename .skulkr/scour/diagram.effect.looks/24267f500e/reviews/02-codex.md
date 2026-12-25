## Box placement misses valid slots between scan steps
- where: packages/diagram/src/effect/place.ts:27 (freeSpot)
- scenario: Add an 80-by-80 stage in a 158-by-128 view at (0, 0) with a 30-by-80 box at (0, 24) and another existing box at (250, 24) outside the view. The stage fits at (54, 24) with both required gaps. The scan advances from x=48 to x=56 past the rightmost allowed x=54, then places the stage to the right of the offscreen box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: grid sampling misses narrow free intervals
- confidence: sure

## Rack collapse invents a decision exit when both wires use the same output
- where: packages/diagram/src/effect/mainChain.ts:74 (skipDecisions)
- scenario: Give a decision yes and no outputs, connect yes to the next stage and also to a later stage on the main chain, and leave no unplugged. Both wires are fed by the same branch. The rack collapses the decision into a through path and a yes bypass, suggesting that the two routes are alternatives and hiding the unused branch. Keep the decision symbol unless the routes originate at distinct outputs.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: exit detection checks destinations without checking output identity
- confidence: sure

## Collapsed rack decisions paint their outputs in the input type's color
- where: packages/diagram/src/effect/rack.ts:118 (rackWires)
- scenario: A decision receives an image and emits number values on both branches, one to the next stage and the other to a later stage accepting numbers. With image and number assigned different colors, both collapsed outgoing paths use the image color despite delivering numbers at their destinations.
- evidence: read
- severity: medium
- fix: packages/diagram/src/effect/mainChain.ts
- size: function
- cause: collapse erases the signal type transition at the decision
- confidence: sure

## Repeated IDs in a custom rack chain desynchronize ports from stage placement
- where: packages/diagram/src/effect/rack.ts:190 (rack)
- scenario: Set chain to ['a', 'b', 'a', 'c'] for a pipeline with a → b → c. The chain layout deduplicates the list and places a, b, c in that order. The rack computes the port assignments with the last occurrence of a, so neither a → b nor b → c counts as a main link and the rack puts their ports on the side. The returned reorder list also contains two entries for a.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: duplicate chain entries removed only by the layout
- confidence: sure

## Lanes chooses wire labels from a different path under the avoid router
- where: packages/diagram/src/effect/lanesRoutes.ts:307 (routeWires)
- scenario: Render lanes with router 'avoid' and a labeled skip wire that takes a corridor around an intervening stage. The label pass measures the avoid fallback through the corridor waypoints. The emitted edge supplies those points as routed bends, which edgeSpecs discards for avoid, so the displayed fallback takes a different route and the label's clearance was checked on the wrong path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measurement treats layout bends as router stops
- confidence: sure

## Lanes falls back to an unchecked label position when clearance fails
- where: packages/diagram/src/effect/lanesRoutes.ts:327 (routeWires)
- scenario: Render a decision with a long named exit on a short wire to the next column. If the label reaches into stage ink on both sides at all candidate points, clearLabel rejects every candidate. The edge still emits its label without any checked placement, so the scene draws it at the default midpoint and can cover either stage. The placement needs to reserve room or suppress the colliding label.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failure to find a clear placement restores default rendering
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

<!-- done: 6 findings, files read: 8 -->
