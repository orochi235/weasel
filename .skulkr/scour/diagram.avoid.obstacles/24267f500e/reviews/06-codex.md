## A connector can route its port stub through a blocking shape
- where: packages/diagram/src/avoid/edgeRoute.ts:42 (exitsOf)
- scenario: Place a narrow third shape across the first few units outside a connector's fixed east port, with the computed exit beyond that shape's padded bounds. The search starts at the clear exit and succeeds, then prepends a stub through the third shape. The same bypass applies when every candidate stub is blocked. The router should reject a stub that crosses a blocking shape.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: blocked stubs survive port filtering
- confidence: sure

## Drag previews keep generated label obstacles at their committed positions
- where: packages/diagram/src/avoid/dragIndex.ts:63 (DragIndex.frame)
- scenario: Drag an endpoint so the midpoint label on its connector moves onto a second connector, while the moved shape stays clear of that second connector. The generated label is absent from the supplied frame obstacles and is kept at its committed box. The second connector is neither marked dirty where the label now overlaps it nor routed around the new label position if it is dirty for another reason.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/router.ts
- size: design
- cause: generated labels never update in the drag index
- confidence: sure

## Unlocking an entire layer leaves its connectors on their stale routes
- where: packages/diagram/src/avoid/install.ts:151 (installAvoidRouting)
- scenario: Lock a connector's layer, move a shape on another layer so it obstructs the connector, then unlock the connector layer. The router correctly skips the locked connector on the move, but the unlock writes a layer operation with no node ids in the edit summary. The edit pass skips routing, so the connector keeps crossing the obstacle until a later node edit.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/editPass.ts, packages/diagram/src/editSummary.ts
- size: design
- cause: layer unlock is absent from the node-only edit gate
- confidence: sure

## A stationary drag continues to preview a cached route after the scene changes
- where: packages/diagram/src/avoid/install.ts:94 (avoidFollower)
- scenario: While dragging a shape, add an obstacle through the previewed connector from another operation, and then produce a preview frame at the same pose and with the same carried waypoints. The commit updates the router, but the follower reuses its old result and overlays the obstructed route. The preview should recompute against the edited scene.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview reuse ignores the scene change token
- confidence: sure

## Fallback routes are indexed without the endpoint boxes used for drawing
- where: packages/diagram/src/avoid/dirty.ts:86 (fullRoute)
- scenario: A locked avoid connector has no stored route and uses fixed ports facing away from each other. Its drawn orthogonal fallback uses the endpoint boxes to choose an outside jog. The router reconstructs a different jog without those boxes, so it can park a label on the wrong segment and count crossings in the wrong place.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/sceneInput.ts, packages/diagram/src/avoid/types.ts
- size: design
- cause: route reconstruction drops the endpoint bounds
- confidence: sure

## Sub-unit channel spacing can disable spreading in open space
- where: packages/diagram/src/avoid/nudge.ts:123 (freeSpan)
- scenario: Set spacing to 0.25 in a diagram with two overlapping movable runs and no nearby obstacles. The search reach is 0.5 on each side, but the one-unit inset is applied to both artificial search bounds, inverting the span. Both connectors keep the same line despite there being room for the requested gap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: obstacle guard distance applied to unobstructed search bounds
- confidence: sure

## Zero search margin can reject a connector that only needs a perpendicular detour
- where: packages/diagram/src/avoid/edgeRoute.ts:90 (routeEdge)
- scenario: Use the plain router with margin 0, no obstacles, a west-facing source at (0, 0), and an east-facing target at (100, 0). The initial search is confined to y = 0, where it cannot turn around to join the outward stubs. The zero-height window already contains the zero-height scene limit, so the call reports no route before it tries a nonzero margin. There is open space on both sides of the line for a route.
- evidence: read
- severity: low
- fix: packages/diagram/src/avoid/router.ts
- size: function
- cause: unpadded scene limit terminates a degenerate first search
- confidence: sure

## Commit benchmark counts clean connectors moved by nudging as dirty
- where: packages/diagram/src/avoid/avoid.bench.ts:84 (commits)
- scenario: A moved shape dirties one connector and causes its reroute to share a channel with an unchanged connector. When nudging updates both, the benchmark counts both map entries as dirty. The printed dirty count can therefore change with channel spreading even when the search workload is unchanged.
- evidence: read
- severity: low
- fix:
- size: line
- cause: returned route count used as dirty count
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
<!-- done: 8 findings, files read: 16 -->
