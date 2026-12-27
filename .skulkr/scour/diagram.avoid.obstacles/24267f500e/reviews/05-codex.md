## An unusable alternative port can suppress a route past a label
- where: packages/diagram/src/avoid/edgeRoute.ts:53 (exitsOf)
- scenario: A 100×60 source at (0, 0) offers east and north ports. At default shape clearance the east stub ends at (111, 30), past another connector's label at x=102–105, y=27–33. The north stub ends at (50, -11), inside the inflated bounds of a shape at x=40–60, y=-30–-16. The raw-box filter drops east and keeps north, then the search rejects north's exit and falls back. The east port can reach a target to the right and should be tried under the documented exception for label-crossing stubs when no clear port is available.
- evidence: read
- severity: medium
- size: function
- cause: raw stub filtering treats an exit inside an inflated blocker as usable
- confidence: sure

## Unlocking a layer leaves its connectors on stale routes
- where: packages/diagram/src/avoid/install.ts:151 (installAvoidRouting)
- scenario: Lock a connector's layer, move an unlocked shape from another layer across its route, then unlock the connector's layer. The move correctly skips routing the locked connector. The unlock produces a layer operation that the edit summary's node sets omit, so the routing pass leaves the stale route crossing the shape until another node edit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/editPass.ts, packages/diagram/src/editSummary.ts
- size: design
- cause: routing invalidation ignores layer lock operations
- confidence: sure

## Nudging can flip a port stub and invalidate the stored route
- where: packages/diagram/src/avoid/nudge.ts:152 (nudgeAxis)
- scenario: Two connectors with 11-unit downward stubs turn onto the same horizontal channel. With their left jogs at different x positions and spacing 30, the lower-coordinate lane moves up 15 units, so its first bend is now 4 units above its downward-facing port. This also occurs with default spacing when four runs share a channel and the top lane moves up 12 units. The stored route then fails routeHolds for a named port and renders as an orthogonal fallback. The spread should preserve each stub's facing.
- evidence: read
- severity: medium
- size: function
- cause: lane positions are constrained by obstacles alone
- confidence: sure

## The dirty index records the wrong fallback jog around endpoint shapes
- where: packages/diagram/src/avoid/dirty.ts:86 (fullRoute)
- scenario: Two 100×60 rectangles at (0, 0) and (200, 0) are connected east-port to east-port by an avoid connector holding no route. The scene's orthogonal fallback receives both boxes and jogs around the rectangles, via y=-16. fullRoute invokes the same fallback without the boxes and uses y=14 instead. The dirty and drag indexes can miss obstacles intersecting the visible jog, and any label on this fallback can be indexed at the wrong station.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/types.ts, packages/diagram/src/avoid/sceneInput.ts
- size: design
- cause: endpoint boxes dropped during fallback reconstruction
- confidence: sure

## Dragging a wall out of an enclosure leaves newly routable connectors on fallback
- where: packages/diagram/src/avoid/dragIndex.ts:77 (DragIndex.frame)
- scenario: A named source port is inside a closed ring of obstacles. The commit finds no path and the orthogonal fallback heads east through the ring's east wall. Drag the west wall far to the west to open the ring. Neither its old nor its new box meets that eastbound fallback, so the preview omits the connector throughout the drag. On release dirtyEdges retries pathless connectors and finds the route through the opening.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts
- size: function
- cause: drag dirty calculation ignores failed searches
- confidence: sure

## A zero search margin can stop before clearing an inflated obstacle
- where: packages/diagram/src/avoid/edgeRoute.ts:90 (routeEdge)
- scenario: Set margin to 0 and keep the default clearance of 10. Route between facing ports at (0, 0) and (100, 0), with a blocker at x=40–60, y=-18–18. At growth 20 the window contains the raw scene limit, so the search stops. The inflated blocker still spans y=-28–28, and one more expansion would find a route.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts
- size: function
- cause: search stops against a limit calculated from uninflated boxes
- confidence: sure

## A stationary drag can keep showing routes computed before a scene edit
- where: packages/diagram/src/avoid/install.ts:117 (avoidFollower.preview)
- scenario: Preview a shape drag and leave the pointer in place. While that drag is active, an edit from a second canvas moves a blocker onto the previewed connector. The scene edit pass updates the router's committed input, but the next preview at the same pose and with the same carried waypoints returns the cached bends from before the edit. The preview should use the new blocker position even before the pointer moves another pixel.
- evidence: read
- severity: medium
- size: function
- cause: follower memo ignores committed scene changes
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

<!-- done: 7 findings, files read: 16 -->
