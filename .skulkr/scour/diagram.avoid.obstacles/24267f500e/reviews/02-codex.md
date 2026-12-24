## Unrouted connectors are indexed along chords instead of their drawn orthogonal legs
- where: packages/diagram/src/avoid/dirty.ts:79 (fullRoute)
- scenario: A connector with no saved route joins an east-facing port at (0,0) to a west-facing port at (100,60). The fallback draws a vertical run between horizontal runs. An obstacle moved over a horizontal run, away from the diagonal chord, can miss the drag dirty test. A label stationed on that chord can also block the wrong place.
- evidence: read
- severity: medium
- fix: packages/diagram/src/routers.ts
- size: function
- cause: fallback geometry reconstructed as straight segments
- confidence: sure

## Changing a label's owning edge can leave a newly blocked route untouched
- where: packages/diagram/src/avoid/dirty.ts:12 (sameObstacle)
- scenario: A label obstacle with the same ID and bounds changes owner from A to B. A's existing route through its former label is now blocked, but the obstacle comparison reports no change and A's ports and waypoints still match.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/dirty.ts
- size: line
- cause: label ownership omitted from obstacle equality
- confidence: sure

## Drag routing ignores changes to a region's membership when its box stays fixed
- where: packages/diagram/src/avoid/dragIndex.ts:62 (frame)
- scenario: A plain router host previews a connector's endpoint moving out of a region's members while the region bounds stay fixed. The frame keeps the committed membership in the obstacle index, allowing the connector through a region that now blocks it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/dirty.ts
- size: function
- cause: drag obstacle identity reduced to bounds
- confidence: sure

## Port stubs can pass through a label the search is meant to avoid
- where: packages/diagram/src/avoid/edgeRoute.ts:52 (routeEdge)
- scenario: With clearance 10 and label clearance 0, an east-facing port at (100,30) has its exit at (111,30). Another edge's label occupies x=102..110 and y=20..40. The search can go freely east from the exit, then the unchecked stub from x=100 to x=111 crosses the label.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/obstacles.ts
- size: function
- cause: collision checks start after the port stub
- confidence: sure

## Test route contexts inflate labels by the shape clearance
- where: packages/diagram/src/avoid/avoidFixture.ts:96 (routeContext)
- scenario: A test supplies a label and uses this helper for the default setup. The index reserves 10 units around it, so a path 6 units away is rejected here even though the same default router permits it with label clearance 4.
- evidence: read
- severity: low
- fix: packages/diagram/src/avoid/avoidFixture.ts
- size: line
- cause: label clearance omitted from fixture index construction
- confidence: sure

## Dependency-only edits skip the avoid routing pass
- where: packages/diagram/src/avoid/install.ts:63 (touched)
- scenario: Retarget an existing avoid connector using the scene's setDependsOn edit without changing its pose or data. The edit summary records fieldsChanged only, so the old route remains stored and the drawn connector can fall back to an obstacle-crossing orthogonal path until a later edit triggers routing.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/install.ts
- size: line
- cause: fieldsChanged omitted from the routing trigger
- confidence: sure

## Rotated shapes can trap their own port exits inside their inflated bounds
- where: packages/diagram/src/avoid/edgeRoute.ts:25 (exitOf)
- scenario: Rotate a 100-by-60 rectangle 45 degrees and connect its named east midpoint port to a distant shape. Relative to the rectangle's center, the port is at (35.36,35.36) and its default stub reaches only (43.13,43.13). The shape's axis-aligned bounds extend to about 56.57 on each axis even before inflation. The search rejects the source as enclosed by its own shape, although extending the stub along that same normal would clear it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/obstacles.ts
- size: function
- cause: fixed stub length assumes the port starts at the indexed bounds
- confidence: sure

## Nudging can turn a valid diagonal port stub away from its port normal
- where: packages/diagram/src/avoid/nudge.ts:146 (nudgeAxis)
- scenario: Two routes share a horizontal run beginning at (11,11), reached diagonally from a port at (0,0) with a 45-degree normal. With room to spread at spacing 8, the nudge changes the stub endpoint's y coordinate by four units. The resulting stub fails routeHolds, so the scene renderer drops the saved avoid route and uses its fallback.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/nudge.ts
- size: function
- cause: nudging assumes adjacent stretches are perpendicular to the moved segment
- confidence: sure

## One connector can be nudged into a different bundle member's label
- where: packages/diagram/src/avoid/nudge.ts:111 (freeSpan)
- scenario: Use the crossing-free pair from nudge.test.ts whose runs at y=100 spread to y=104 for r1 and y=96 for r2. Place r2's label at x=150..190 and y=103..117 and use label clearance zero. Both original runs clear the label. The span check skips it because r2 belongs to the bundle, so r1 is shifted through the label.
- evidence: read
- severity: medium
- fix: packages/diagram/src/avoid/nudge.ts
- size: function
- cause: a label owner's exemption is applied to the full bundle
- confidence: sure

## A diagonal segment can falsely fail the obstacle check in routing fixtures
- where: packages/diagram/src/avoid/avoidFixture.ts:104 (entersBox)
- scenario: A diagonal port stub from (0,0) to (10,10) and an obstacle at x=1..3 and y=7..9 have overlapping bounding boxes but no intersection. The helper reports that the stub enters the obstacle, so the route assertions in scenes.fixture.ts can reject valid diagonal stubs.
- evidence: read
- severity: low
- fix: packages/diagram/src/avoid/avoidFixture.ts
- size: function
- cause: segment bounding-box overlap used as a segment intersection test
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

<!-- done: 10 findings, files read: 14 -->
