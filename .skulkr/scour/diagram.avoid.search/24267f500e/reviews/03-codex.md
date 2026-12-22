## Seeding a locked connector can suppress its first reroute after unlocking
- where: packages/diagram/src/avoid/router.ts:174 (seed)
- scenario: Install routing on a scene with a locked connector holding bends, then unlock it before any routing commit. Seed recorded its stop key, and the first unlocked update sees matching stops, existing bends and unchanged obstacles, so it leaves the old bends in place. The locked option promises a reroute on the next update after unlocking.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts
- size: line
- cause: seed records locked connectors as already routed
- confidence: sure

## A label moved by routing can obstruct a connector already processed in the same commit
- where: packages/diagram/src/avoid/router.ts:241 (routeDirty)
- scenario: Route two new connectors in input order. The first crosses the location where the second will put its midpoint label, while the second's fallback label currently sits elsewhere. The first search succeeds, the second replaces its label obstacle, and only failed searches are eligible for retry. The commit records the new label position as settled, so even an unchanged follow-up update leaves the first connector through the label.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts
- size: design
- cause: label changes invalidate successful routes without marking them dirty
- confidence: sure

## Labels on skipped self-loops disappear from the routing obstacles
- where: packages/diagram/src/avoid/sceneInput.ts:121 (avoidSceneInput)
- scenario: An avoid self-loop with an unnamed port is excluded from routing, but still draws via the edge fallback. Its label belongs to an edge already queued for routing, so skipping the loop also loses the label obstacle and other connectors can pass through it. The same omission applies to an edge with no facing port sites. Labels of connectors excluded from routing should be stationary obstacles.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/sceneInput.ts, packages/diagram/src/avoid/specRoutes.ts
- size: function
- cause: label classification happens before connector eligibility checks
- confidence: sure

## Crossing a straight run at its retained waypoint costs zero
- where: packages/diagram/src/avoid/segments.ts:81 (SegmentIndex.crossings)
- scenario: A routed vertical connector has a retained waypoint at (100,100) with segments extending north and south. A candidate horizontal step crosses it at (100,100). Both indexed segments reject the intersection because it is an endpoint, so the search pays zero for a genuine crossing. Moving the waypoint along the same straight run makes the identical crossing cost one penalty.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/segments.ts
- size: function
- cause: indexed segments exclude both endpoints regardless of straight continuation
- confidence: sure

## Aligned ports facing away from each other cannot route in open space
- where: packages/diagram/src/avoid/search.ts:99 (searchLeg)
- scenario: A plain-data host uses no obstacle boxes and supplies a source port at (0,0) facing west and a target at (100,0) facing east. An orthogonal route can leave west, turn off the shared row, pass east of the target and arrive heading west. Every point passed into the graph is on y=0, including the point behind the target exit. Enlarging the window adds no off-row vertices, so the router reports no route.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/search.ts, packages/diagram/src/avoid/visibility.ts
- size: function
- cause: search graph has no transverse detour lines when the inputs are collinear
- confidence: sure

## Rotary drags can move ports without selecting their connectors for preview
- where: packages/diagram/src/avoid/router.ts:130 (preview)
- scenario: Begin a transform from a committed scene and rotate a rectangular participant around its center while keeping its stored x, y, width and height. Its named port moves, but the committed drag index selects attached connectors only when an obstacle box changes. The transform follower reaches the router because it detects rotation, but the router returns no reroute for the moved port, so the connector keeps stale bends or draws the fallback during the transform.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts, packages/diagram/src/avoid/dragIndex.ts
- size: function
- cause: drag invalidation tracks obstacle rectangles without tracking endpoint changes
- confidence: sure

## The property-test oracle accepts routes through connector labels
- where: packages/diagram/src/avoid/scenes.fixture.ts:141 (checkRoutes)
- scenario: Generate two connectors, give one a midpoint label, and route the other across its final label box. The fixture supplies labels on edges rather than in input.obstacles, and the checker never computes the label boxes from the returned routes. It also explicitly skips static label obstacles. The check therefore passes a route that violates label avoidance.
- evidence: read
- severity: low
- fix: packages/diagram/src/avoid/scenes.fixture.ts
- size: function
- cause: obstacle assertions omit both generated and static label boxes
- confidence: sure

## A container header can share an obstacle key with an ordinary node
- where: packages/diagram/src/avoid/sceneInput.ts:34 (headerIdOf)
- scenario: A diagram gives a container the ID pool and a separate participant the ID pool/header. Both are legal distinct scene IDs, but their routing obstacle IDs collide. The committed map retains only one box under that key, and during a drag the obstacle index can replace the other box or retain a ghost of the moved box instead of tracking the two independently.
- evidence: read
- severity: low
- fix: packages/diagram/src/avoid/sceneInput.ts, packages/diagram/src/avoid/specRoutes.ts, packages/diagram/src/avoid/router.ts
- size: design
- cause: synthetic header keys share the user node ID namespace
- confidence: sure

## Files read

packages/diagram/src/avoid/router.ts
packages/diagram/src/avoid/sceneInput.ts
packages/diagram/src/avoid/scenes.fixture.ts
packages/diagram/src/avoid/search.ts
packages/diagram/src/avoid/segments.ts
packages/diagram/src/avoid/specRoutes.ts
packages/diagram/src/avoid/stateTable.ts
packages/diagram/src/avoid/turns.ts
packages/diagram/src/avoid/types.ts
packages/diagram/src/avoid/useAvoidRouting.ts
packages/diagram/src/avoid/visibility.ts

<!-- done: 8 findings, files read: 11 -->
