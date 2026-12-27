## A blocked named port can route straight through a neighboring shape
- where: packages/diagram/src/avoid/edgeRoute.ts:46 (exitsOf)
- scenario: An arithmetic-router caller supplies an east-facing port at (0, 0) on a shape with bounds x=-20..20 and y=-10..10. A second shape occupies x=4..8 and y=-5..5. With default clearance the first port exits at (31, 0), safely past both inflated boxes, and the graph can connect it to a west-facing port farther right. The assembled route crosses the second shape because the stub from (0, 0) to (31, 0) bypasses collision checking. The documented exception allows unavoidable label intersections. A blocking shape should disqualify the stub.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/types.ts
- size: function
- cause: single-port shortcut and unconditional blocked-stub fallback
- confidence: sure

## Nudging can reverse the segment that leaves a named port
- where: packages/diagram/src/avoid/nudge.ts:151 (nudgeAxis)
- scenario: Two connectors leave opposing nearby ports for an overlapping horizontal run at y=0. One leaves south from (0, -2), bends at (0, 0) and (100, 0), and ends at (100, -20). The other leaves north from (10, 2), bends at (10, 0) and (110, 0), and ends at (110, 20). With no blocking boxes and the default spacing of 8, the bundle assigns the first run y=-4 and the second y=4. Both departure segments now point back into their ports. Short stubs are possible with clearance 0 and a turn after the one-unit exit. The saved routes then fail routeHolds and the scene draws a fallback.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/nudge.ts
- size: function
- cause: lane offsets ignore adjoining segment direction and length
- confidence: sure

## Unlocking a layer leaves its avoid connectors on stale routes
- where: packages/diagram/src/avoid/install.ts:151 (installAvoidRouting)
- scenario: Lock the layer holding an avoid connector, then move one of its endpoints on another layer. Routing skips the locked connector and clears its remembered stops. Unlock the connector layer with scene.setLayerLocked. The core edit summary names no changed node for this operation, so the pass returns before the router can see the unlock. The connector keeps stale route data or draws its fallback until another node edit, instead of rerouting when unlocked.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/editPass.ts
- size: function
- cause: edit-pass gate only recognizes node-level changes
- confidence: sure

## Identical drag frames can reuse routes after scene geometry changes
- where: packages/diagram/src/avoid/install.ts:95 (avoidFollower)
- scenario: Preview a dragged endpoint, move another shape into the previewed path through a live scene edit, then preview the same endpoint pose again. The edit pass updates the router, but still returns true for the follower's identical frame and waypoint data. It emits the old preview route even though the obstacle has moved. The cached answer needs to depend on the committed scene as well.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/install.ts
- size: function
- cause: preview cache omits scene changes
- confidence: sure

## Commit and preview index a different fallback from the one the connector draws
- where: packages/diagram/src/avoid/dirty.ts:86 (fullRoute)
- scenario: An avoid connector without a stored route has two named east-facing ports at (0, 0) and (100, 0) on boxes that span y=-20..20. Both east-facing ends require a fallback jog. The renderer passes the endpoint boxes to orthogonal, which can put the horizontal jog at y=-36. fullRoute supplies neither box and puts it at y=-16. A midpoint label obstacle can therefore sit 20 units away from its drawn location. Segment queries also use the wrong fallback jog.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/types.ts, packages/diagram/src/avoid/sceneInput.ts
- size: design
- cause: fallback reconstruction discards endpoint bounds
- confidence: sure

## Drag previews can miss a path that opens when an obstacle moves
- where: packages/diagram/src/avoid/dragIndex.ts:76 (frame)
- scenario: An avoid connector starts inside a pocket enclosed by obstacles, and its last committed search failed. Its orthogonal fallback crosses the east wall. Drag the north wall away to open a route out of the pocket. Neither endpoint moves and the fallback meets neither the old nor the new north wall, so the drag index omits the edge. The committed update retries pathless edges after an obstacle change and can route through the new opening. The drag leaves the fallback in place until release.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts
- size: function
- cause: drag candidates omit the pathless retry set
- confidence: sure

## Zero margin can stop before the search tries any detour
- where: packages/diagram/src/avoid/edgeRoute.ts:90 (routeEdge)
- scenario: Call createAvoidRouter with margin 0 and offset-free ports supplied directly, with no obstacles. Put a west-facing source at (0, 0) and an east-facing destination at (100, 0). Their exits are (-11, 0) and (111, 0), so the first window already contains the limit built from the original ports. The zero-height window has no room to turn and leaves the connector unrouted. An expanded window could route around the two outward-facing stubs.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts
- size: function
- cause: a port-coordinate limit is treated as sufficient turning room
- confidence: sure

## Nudging can turn an overlapping bundle into a right-angle crossing
- where: packages/diagram/src/avoid/nudge.ts:89 (order)
- scenario: Route A goes through (0,-20), (0,0), (100,0), (100,20). Route B goes through (10,20), (10,0), (110,0), (110,-20). The low-end ordering puts A at y=-4 and B at y=4 with default spacing, but A's outgoing vertical segment at x=100 now crosses B's horizontal segment. There were no transverse interior crossings before spreading. The high end needs the opposite order, so the bundle cannot be spread this way without adding a crossing.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/nudge.ts
- size: function
- cause: departure ordering overrides conflicting arrival ordering
- confidence: sure

## Labels on rerouted connectors keep blocking their old positions during a drag
- where: packages/diagram/src/avoid/dragIndex.ts:66 (frame)
- scenario: Drag an endpoint of a labeled avoid connector so its midpoint label moves onto the path of a second connector. The preview renderer derives the label pose from the displayed route. The drag index only swaps in obstacles from the frame's input; labels generated from avoid routes are excluded from those updates and remain at committed locations. The second connector can run through the moved label, and other reroutes can detour around its now-empty old position until release.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts
- size: design
- cause: drag-only obstacle updates preserve the committed label snapshot
- confidence: sure

## Avoid-label obstacle placement ignores line jumps on the drawn connector
- where: packages/diagram/src/avoid/labels.ts:14 (labelObstacle)
- scenario: An avoid connector has line jumps and a label at its midpoint or near a jump. The label's derive hook stations it on the path returned by edgeDerivePath, including its jump arcs. The obstacle calculation stations it on the unadorned polyline. A jump changes the path length and can change the tangent used for an offset label, so an unrelated connector can avoid a box that differs from the drawn label's box.
- evidence: read
- severity: low
- fix: packages/diagram/src/avoid/types.ts, packages/diagram/src/avoid/sceneInput.ts, packages/diagram/src/avoid/router.ts
- size: design
- cause: label obstacles station against a different path geometry
- confidence: sure

## The fixture's configurable pitch can violate its documented clearance
- where: packages/diagram/src/avoid/avoidFixture.ts:49 (randomShapes)
- scenario: Generate two shapes at pitch 100. If both widths round to 100 and the horizontal random samples match, adjacent rectangles touch. Such widths occur in the documented random range. The fixture promises a gap of at least three clearances, so its output can invalidate a routing test that relies on that guarantee.
- evidence: read
- severity: low
- fix: packages/diagram/src/avoid/avoidFixture.ts
- size: function
- cause: the jitter range becomes negative when pitch is below width plus padding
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
