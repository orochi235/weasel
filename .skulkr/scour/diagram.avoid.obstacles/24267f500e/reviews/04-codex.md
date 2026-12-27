## A port stub can route through an unrelated shape
- where: packages/diagram/src/avoid/edgeRoute.ts:46 (exitsOf)
- scenario: Give a 100 by 60 card a single east-facing recessed port at (50, 30), place a small overlapping card at x=65–80 and y=20–40, and connect to a west-facing port well to the right. At default clearance the source exit is (111, 30), outside both inflated boxes. The search sees a clear path from there and prepends a stub through the small card. Only the source card should be exempt from shape blocking on that stub.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/edgeRoute.ts
- size: function
- cause: single exits bypass stub validation and the fallback restores stubs blocked by shapes
- confidence: sure

## The dirty-route index omits the bounds used to draw an orthogonal fallback
- where: packages/diagram/src/avoid/dirty.ts:86 (fullRoute)
- scenario: Seed an unrouted connector between the west ports of two 100 by 60 cards at (0, 0) and (200, 0). The renderer passes both card bounds to the fallback, so the left-pointing departure jog goes above the cards at y=-16. The router computes the fallback without bounds and indexes a horizontal path at y=30. A drag obstacle can hit the drawn jog without entering the indexed route's clearance, leaving the connector out of the preview's dirty set. The same mismatch affects label placement on that fallback.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/dirty.ts, packages/diagram/src/avoid/sceneInput.ts, packages/diagram/src/avoid/types.ts
- size: design
- cause: fallback reconstruction drops endpoint bounds
- confidence: sure

## Drag frames keep a moving connector label at its committed position
- where: packages/diagram/src/avoid/dragIndex.ts:65 (frame)
- scenario: Drag both ends of a labeled connector downward until its midpoint label lies over a second connector. The drag index preserves the label generated at commit because the frame supplies attached labels on their edges, outside its obstacle array. The second edge can continue through the previewed label, and routes can still detour around the label's old position.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/dragIndex.ts, packages/diagram/src/avoid/router.ts
- size: design
- cause: generated label obstacles stay frozen through preview updates
- confidence: sure

## Layer unlock skips the reroute that would repair a locked wire
- where: packages/diagram/src/avoid/install.ts:151 (installAvoidRouting)
- scenario: Lock a wire's layer, move an unlocked box across the wire, then unlock the wire's layer. The move correctly leaves the wire alone. Unlock reports no changed node IDs, so routing leaves the wire crossing the box until a later node edit. The unlock edit should let the router repair the now-writable wire.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/install.ts, packages/core/src/core/scene/editPass.ts
- size: design
- cause: routing's edit guard cannot see layer lock changes
- confidence: sure

## An active drag can replay routes computed before another scene edit
- where: packages/diagram/src/avoid/install.ts:94 (avoidFollower)
- scenario: Pause a shape drag while another editor or canvas moves a second obstacle across the previewed connector. On the next drag frame within one pixel of the previous one, the follower returns its old route even after the scene edit has refreshed the router. The surviving preview can also write route data for a connector just locked by that edit.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/install.ts
- size: function
- cause: preview reuse keys on transform poses and waypoint data alone
- confidence: sure

## A label on a hopped connector occupies a different box from the one routing uses
- where: packages/diagram/src/avoid/labels.ts:13 (labelObstacle)
- scenario: Place a label at the middle of an avoid connector with a centered hop over another connector. The scene stations the label on the drawn hop, while routing stations it on the straight run underneath. A later edge can clear the computed obstacle and still hit the visible label.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/labels.ts, packages/diagram/src/avoid/sceneInput.ts, packages/diagram/src/avoid/types.ts
- size: design
- cause: obstacle placement discards the hop geometry read by label derivation
- confidence: sure

## Nudging can turn a shared channel into a crossing
- where: packages/diagram/src/avoid/nudge.ts:89 (order)
- scenario: One connector enters a horizontal bundle from above at x=0 and leaves below at x=80. Another enters from below at x=10 and leaves above at x=100. With room to spread, left-side order puts the first connector above the second, so the first connector's exit leg crosses the second's horizontal run at x=80. The original routes shared a run without that transverse crossing. The nudge should preserve the shared run where the two ends demand incompatible orders.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/nudge.ts
- size: function
- cause: left-side order wins without checking the exit order
- confidence: sure

## Nudging can reverse a port stub
- where: packages/diagram/src/avoid/nudge.ts:153 (nudgeAxis)
- scenario: Pass two identical routes from north-facing ports at (0, 11) and (100, 11) to the nudger, each with a horizontal run at y=-1 and no obstacle boxes. With spacing 32, the higher-y run moves to y=15, reversing both stubs. The drawer then rejects the result via routeHolds. Spreading must preserve port directions even when no box constrains the offset.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/nudge.ts
- size: function
- cause: spread positions are validated against obstacles alone
- confidence: sure

## The route index can infer a different free port from the renderer
- where: packages/diagram/src/avoid/dirty.ts:83 (fullRoute)
- scenario: Seed an avoid connector with no stored route or waypoints. Its source is a small square with compass ports centered at (0, 0), its target is a tall card centered at (80, 200) with a single north port at (80, 0). The renderer aims the source at the target center and takes its south port. The dirty-route index aims at the target port and takes the source's east port, indexing a different fallback and stationing any label on it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/dirty.ts, packages/diagram/src/avoid/sceneInput.ts, packages/diagram/src/avoid/types.ts
- size: design
- cause: endpoint aims substitute the centroid of available ports for the other node's center
- confidence: sure

## Small connector spacing is ignored in an empty channel
- where: packages/diagram/src/avoid/nudge.ts:123 (freeSpan)
- scenario: Set spacing to 0.5 world units and route two connectors with overlapping interior runs in an empty channel. Their search reach is one unit on each side, and the unconditional one-unit inset removes all that room. Both remain on the same line despite having the requested half-unit of clearance from each other available.
- evidence: read
- severity: low
- fix: packages/diagram/src/avoid/nudge.ts
- size: function
- cause: fixed obstacle inset also consumes the unobstructed probe extent
- confidence: sure

## Commit benchmark counts rewritten routes as dirty connectors
- where: packages/diagram/src/avoid/avoid.bench.ts:86 (commits)
- scenario: A moved shape dirties one connector that shares a channel with a clean neighbor. The commit can rewrite both via nudging, so routes.size records two under the dirty column even though only one entered the search. This attributes bundle work to the number of dirty connectors when comparing timings.
- evidence: read
- severity: low
- fix: packages/diagram/src/avoid/avoid.bench.ts
- size: line
- cause: benchmark label treats every route in the output map as a dirty edge
- confidence: sure

## Files read

packages/diagram/src/avoid/avoid.bench.ts
packages/diagram/src/avoid/avoidFixture.ts
packages/diagram/src/avoid/avoidScene.bench.ts
packages/diagram/src/avoid/dirty.ts
packages/diagram/src/avoid/dragIndex.ts
packages/diagram/src/avoid/edgeRoute.ts
packages/diagram/src/avoid/grid.ts
packages/diagram/src/avoid/hash.ts
packages/diagram/src/avoid/heap.ts
packages/diagram/src/avoid/holds.ts
packages/diagram/src/avoid/index.ts
packages/diagram/src/avoid/install.ts
packages/diagram/src/avoid/labels.ts
packages/diagram/src/avoid/nudge.ts
packages/diagram/src/avoid/obstacles.ts
packages/diagram/src/avoid/routedNodes.ts

<!-- done: 11 findings, files read: 16 -->
