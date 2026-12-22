## Connectors skipped for unusable endpoints lose their label obstacles
- where: packages/diagram/src/avoid/sceneInput.ts:130 (avoidSceneInput)
- scenario: Give an avoid connector an explicit port that is subsequently removed, while the connector and its label remain in the scene. The connector is selected into edgeNodes and then skipped for having no facing port. Its label is absent both from edges and from obstacles, so another connector can route through a still-rendered label. The same omission applies to a visible self-loop skipped before port resolution.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/specRoutes.ts
- size: function
- cause: fixed label obstacles are collected before all routing eligibility checks
- confidence: sure

## Container headers can reuse real node IDs
- where: packages/diagram/src/avoid/sceneInput.ts:34 (headerIdOf)
- scenario: A data-backed diagram has a pool with ID p and a participant with ID p/header. Both obstacles get the same ID. The commit map can remember only one box, and replacing either obstacle in a drag can remove the other obstacle's hash entry. Both must keep separate identities.
- evidence: read
- severity: low
- fix: packages/diagram/src/avoid/specRoutes.ts, packages/diagram/src/avoid/router.ts, packages/diagram/src/avoid/obstacles.ts, packages/diagram/src/avoid/dragIndex.ts
- size: design
- cause: synthetic headers share the authored node ID space
- confidence: sure

## A failed connector's fallback can be written back as a successful avoid route
- where: packages/diagram/src/avoid/router.ts:274 (bundleOf)
- scenario: A connector failed to route and the caller removed its stored bends. On an unrelated update with no obstacle changes it is treated as clean. Its fallback polyline, including authored waypoints, is indexed in clean. If a freshly routed connector meets one of its segments, bundleOf admits it and commit can persist its nudged fallback as an avoid route, even across the obstacle that made the search fail. It should remain pathless until a search succeeds.
- evidence: read
- severity: medium
- size: function
- cause: pathless fallbacks and valid clean routes share the nudge candidate index
- confidence: sure

## The search limit omits labels attached to routed connectors
- where: packages/diagram/src/avoid/router.ts:137 (commit)
- scenario: On a compact diagram, give a locked connector a tall label between two other ports, with the label extending beyond both ends of the search limit above and below. The label goes into the obstacle index but not limitOf's input. The search stops growing before it can round either edge of the label and reports no route. The limit should cover the obstacles the search actually sees, also in a preview before seeding.
- evidence: read
- severity: medium
- size: function
- cause: the search bounds use the original input instead of the indexed obstacles
- confidence: sure

## Later routes can place labels across routes already accepted in the same commit
- where: packages/diagram/src/avoid/router.ts:240 (routeDirty)
- scenario: Route A first, then route B so B's midpoint label moves from its fallback position onto A. B's line can avoid A while its offset label still covers A. The label replacement affects only later searches and the retry loop only visits failures. The commit snapshots the new label position as settled, so even an unchanged follow-up update leaves A crossing it.
- evidence: read
- severity: medium
- size: design
- cause: label movement invalidates previously accepted routes without scheduling them again
- confidence: sure

## The property-test oracle accepts routes through other connectors' labels
- where: packages/diagram/src/avoid/scenes.fixture.ts:141 (checkRoutes)
- scenario: The generator creates labeled connectors, and a route through one of those labels passes checkRoutes as long as it fits its ports and avoids shapes. The oracle never builds the attached labels' boxes and also skips explicit label obstacles. A routed answer through another connector's label should fail the applicable label-clearance check.
- evidence: read
- severity: low
- size: function
- cause: the route oracle checks shape obstacles only
- confidence: sure

## Aligned ports in open space cannot take a detour to satisfy their headings
- where: packages/diagram/src/avoid/search.ts:56 (legEnds)
- scenario: Use the public plain-box router for two ports at (0,0) and (100,0), both facing east, with no blocking boxes. The receiving port must be approached heading west. The source, target, and approach point all have y=0, so even an expanded window generates only one horizontal row. The search returns null even though a jog to y=20 and back at x=130 gives a legal approach from the east.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/visibility.ts
- size: function
- cause: graph seeds supply no perpendicular detour coordinates in open space
- confidence: sure

## A straight run split at an authored waypoint loses its crossing penalty
- where: packages/diagram/src/avoid/segments.ts:81 (crossings)
- scenario: A vertical connector through (50,50) has a waypoint there, so its stored vertical run is split into (50,0)–(50,50) and (50,50)–(50,100). A horizontal search step from (0,50) to (100,50) pays zero for crossing it because both indexed segments exclude their endpoints. Removing the waypoint without changing the geometry makes the crossing cost apply.
- evidence: read
- severity: medium
- size: function
- cause: indexed segment endpoints exclude crossings even at straight-through vertices
- confidence: sure

## Clearing all routable edges leaves the previous spec router state cached
- where: packages/diagram/src/avoid/specRoutes.ts:129 (createSpecRouter)
- scenario: Route a large set of edges and then keep the mounted DiagramView while replacing its data with an empty diagram. The empty result is returned but the old held routes, router route caches, obstacle snapshot, and drag indexes remain in the closure indefinitely. A later edge with a reused ID can also inherit the route of the removed edge if its stops and obstacle geometry match.
- evidence: read
- severity: low
- size: line
- cause: the empty case bypasses incremental state reconciliation
- confidence: sure

## Unlocking a seeded connector can leave its old route in place
- where: packages/diagram/src/avoid/router.ts:174 (createAvoidRouter.seed)
- scenario: Install the live router on a scene with a locked connector holding a route, then unlock it before any other edit. Seed has already recorded its stops key. The first update sees an unlocked connector with a route, identical stops and unchanged obstacles, and skips it. The documented next-update reroute after unlocking only works if an update had already seen the connector locked.
- evidence: read
- severity: medium
- size: line
- cause: seed records a current stops key for locked connectors
- confidence: sure

## Routing specs overwrites a locked connector's stored route
- where: packages/diagram/src/avoid/specRoutes.ts:120 (createSpecRouter)
- scenario: Pass createSpecRouter a DiagramSpec with locked set and a stored avoid route, then add an obstacle near that route. The spec adapter drops both the lock and the supplied route when it constructs AvoidEdge, and replaces the stored route with its own. The live scene adapter preserves a locked connector and routes other connectors with its existing line and labels in place.
- evidence: read
- severity: medium
- size: function
- cause: the spec adapter substitutes its incremental route cache for authored locked state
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

<!-- done: 11 findings, files read: 11 -->
