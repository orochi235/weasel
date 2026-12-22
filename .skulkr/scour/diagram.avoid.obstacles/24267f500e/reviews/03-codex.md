## Routing can cross a blocker between a port and its stub exit
- where: packages/diagram/src/avoid/edgeRoute.ts:52 (routeEdge)
- scenario: Put a thin unrelated shape or a small connector label across the first few units in front of a fixed port, with its inflated box ending before the stub exit. For example, a label spanning x=4–6 across an east-facing port at (0,0) inflates to x=0–10 with default label clearance, while the exit is at x=11. The search can leave the exit eastward and succeed, then the prepended segment crosses that label. The port candidate should be rejected when its stub crosses a blocker other than the shape it leaves.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/obstacles.ts
- size: function
- cause: collision checks start at the stub exit
- confidence: sure

## Changing a label's owner at the same position leaves affected routes clean
- where: packages/diagram/src/avoid/dirty.ts:12 (sameObstacle)
- scenario: A host using createAvoidRouter reassigns a fixed-position label obstacle from connector A to connector B, preserving its id and box. A's stored route may run through its own old label. The comparison ignores ownership, so the change does not dirty A even though that box now blocks it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: obstacle equality omits label ownership
- confidence: sure

## Fixed ports on rotated shapes can have no usable exit in open space
- where: packages/diagram/src/avoid/edgeRoute.ts:25 (exitOf)
- scenario: Rotate a 100-by-100 square 45 degrees and connect its east midpoint port to another shape in open space. When the square is represented by its world-aligned bounds, the east port is about (35,35) relative to the center and the box extends to about (71,71). The default 11-unit stub ends around (43,43), still inside the square's inflated obstacle box. The search rejects the source and falls back even though continuing outward along the same normal would reach free space.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/obstacles.ts
- size: function
- cause: stub length assumes the port lies on the obstacle box boundary
- confidence: likely

## The router indexes an unrouted connector along a different path from the renderer
- where: packages/diagram/src/avoid/dirty.ts:79 (fullRoute)
- scenario: A connector with fixed east and west facing ends at (0,0) and (100,100) has no stored route. Its orthogonal fallback runs horizontally to x=50, vertically to y=100, then horizontally to the end. The index instead uses the diagonal between the ends. This also puts its midpoint label around (50,50) by coincidence, but a quarter-position label sits at (25,25) on the indexed diagonal and (50,0) on the drawn fallback. Another connector can be routed through the visible label while avoiding the phantom one.
- evidence: read
- severity: medium
- fix: packages/diagram/src/routers.ts
- size: function
- cause: fallback geometry reconstructed without the fallback router
- confidence: sure

## Nudging can move a connector through a different connector's label
- where: packages/diagram/src/avoid/nudge.ts:111 (freeSpan)
- scenario: Two routes share an interior horizontal run at y=0. A label owned by the lower-lane connector is offset above that run, begins at y=3, and overlaps the shared x interval. With clearance configured so the original runs are valid, default spacing can put the other connector at y=4 through the label. The span calculation ignores that label for both connectors because its owner is anywhere in the bundle.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: bundle-wide label exemption
- confidence: sure

## Nudging can reverse the heading at a fixed port
- where: packages/diagram/src/avoid/nudge.ts:145 (nudgeAxis)
- scenario: Two connectors bundle interior horizontal runs at y=11 just after leaving south-facing fixed ports at y=0. With spacing set to 30 in an open channel, a run shifted by -15 moves its first turn to y=-4. The first segment then points north, so routeHolds rejects the stored route and the renderer falls back. The shift needs to preserve the direction of the segment leaving the port.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: spread ignores the heading and length of adjacent port runs
- confidence: sure

## Preview ignores new obstacles and keeps removed obstacles
- where: packages/diagram/src/avoid/dragIndex.ts:57 (frame)
- scenario: A plain-data caller seeds the router, then supplies a preview with a moved endpoint and a newly inserted obstacle across that connector's preview corridor. The new obstacle has no committed entry and is skipped, so the dirty connector searches through it. Conversely, omitting a committed obstacle leaves it in the index, so a reroute can still detour around it. A preview should use the obstacles supplied for that frame without committing them.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview diff only supports displaced committed obstacles
- confidence: sure

## Preview ignores a moved shape's change in region membership when its box stays fixed
- where: packages/diagram/src/avoid/dragIndex.ts:62 (frame)
- scenario: A plain-data host previews a connector endpoint being moved and added to a region whose bounds stay fixed. The frame dirties the connector through its moved endpoint, but routing still treats the region as blocking it using the previous membership. The same region and endpoint in a commit instead allow the connector through.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/dirty.ts
- size: function
- cause: drag obstacle comparisons only inspect bounds
- confidence: sure

## Changing waypoint previews alone can leave the follower output stale
- where: packages/diagram/src/avoid/install.ts:108 (avoidFollower)
- scenario: Call the installed follower twice with the same poses and different preview waypoint data for a connector attached to the moved shape. The first frame routes through the first set of waypoints. The second returns that same route and edge data without reading the new waypoints, even though the follower receives them as input and normally copies them into the routing request.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: follower memoization only inspects poses
- confidence: sure

## Files read
packages/diagram/src/avoid/avoid.bench.ts
packages/diagram/src/avoid/avoidFixture.ts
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
<!-- done: 9 findings, files read: 14 -->
