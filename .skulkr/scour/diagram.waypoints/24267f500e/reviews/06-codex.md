## Route drag overwrites route edits made while the gesture is open
- where: packages/diagram/src/waypointAction.ts:173 (createRouteEditAction)
- scenario: Start dragging a bend, then update that edge's waypoints through a scene op before releasing. Release checks that the edge still exists and is eligible but builds its new waypoints from the press snapshot, discarding the intervening route edit. The gesture should stop or rebase when its underlying route changes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unchecked press-time route snapshot
- confidence: sure

## Pinning a later segment of a revisiting route can remove or reorder earlier waypoints
- where: packages/diagram/src/waypoints.ts:168 (pinSegment)
- scenario: Route an avoid edge through a point, around a detour, and back through the same point, then drag a segment incident to its second visit. Each waypoint is mapped to its first occurrence and endpoint filtering removes every matching coordinate. The earlier visit should retain its waypoint and ordering.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: coordinate matching without occurrence order
- confidence: sure

## An along-segment drag can take ownership of an unchanged route
- where: packages/diagram/src/waypointAction.ts:118 (waypointsAt)
- scenario: Select an obstacle-routed edge and drag its horizontal segment bar horizontally with snapping disabled. The perpendicular offset is zero, yet pinSegment inserts two author waypoints, potentially coincident on a short segment, and the commit clears layout ownership. A bar that slides only vertically should leave the route untouched in this gesture.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero-motion check precedes axis projection
- confidence: sure

## Moving both ends of a hand-routed edge loses the waypoint translation on data round-trip
- where: packages/diagram/src/sceneSync.ts:127 (changes)
- scenario: Use the README's onMove callback with applyDiagramEdit and an edge with explicit DataEdge.waypoints. Move both endpoints together. The follower translates the waypoints in the scene, but the sync report stores the new points as routed and dataEdges.ts gives the old explicit waypoints priority on rebuild. The rebuilt edge should retain the translated authored points and their ownership.
- evidence: read
- severity: medium
- fix: packages/diagram/src/applyEdit.ts
- size: design
- cause: route reports omit waypoint ownership
- confidence: sure

## Tree layout claims a direct child ahead of the first depth-first path to it
- where: packages/diagram/src/tree.ts:66 (forestOf)
- scenario: With nodes ordered A, B, C and edges A→B, A→C, B→C, the documented depth-first walk reaches C through B. The implementation marks both B and C before entering B, leaving C at depth one under A instead of depth two under B.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: sibling claims made before subtree traversal
- confidence: sure

## A full-width left header draws its divider across the bottom
- where: packages/diagram/src/shape.ts:117 (dividerPath)
- scenario: Resize a container with a left header until its width is at most the configured header depth. headerBox clamps the header to the box width and dividerPath takes its horizontal branch, putting the divider along the bottom instead of at the right edge of the left header.
- evidence: read
- severity: low
- fix:
- size: line
- cause: header orientation inferred from clamped width
- confidence: sure

## A rotated parent makes a click stencil inherit rotation that a drag preserves in world space
- where: packages/diagram/src/stencil.ts:56 (placedBounds)
- scenario: With a rotatable container admitting a stencil, click inside it instead of dragging. stencilTool localizes the unrotated placement into the container frame, then placedBounds rebuilds the click pose from x, y, width and height and drops the compensating angle. The drag branch retains the localized pose. Both placements should preserve the world orientation of the placement supplied by the tool.
- evidence: read
- severity: low
- fix:
- size: line
- cause: click sizing discards pose fields
- confidence: likely

## Waypoint follower drops parent changes when the stored pose is unchanged
- where: packages/diagram/src/waypointFollower.ts:70 (movedBy)
- scenario: A transform batch reparents both endpoints into the same translated group and writes their existing local pose objects as their poses. writtenBy reports the new parents, but movedBy skips both entries because the pose references match. Both ends move by the same world offset while the waypoints stay behind.
- evidence: read
- severity: medium
- fix: packages/core/src/core/ops/writtenBy.ts
- size: function
- cause: pose identity used as the sole movement test
- confidence: sure

## Files read

packages/diagram/src/rowStyle.ts
packages/diagram/src/sceneSync.ts
packages/diagram/src/selfLoop.ts
packages/diagram/src/shape.ts
packages/diagram/src/specWorld.ts
packages/diagram/src/stencil.ts
packages/diagram/src/stencilTool.ts
packages/diagram/src/subpaths.ts
packages/diagram/src/testing/dataClusters.ts
packages/diagram/src/trait.ts
packages/diagram/src/tree.ts
packages/diagram/src/types.ts
packages/diagram/src/unknownRefs.ts
packages/diagram/src/useFaceRemeasure.ts
packages/diagram/src/usePagesView.ts
packages/diagram/src/waypointAction.ts
packages/diagram/src/waypointFollower.ts
packages/diagram/src/waypointLayer.ts
packages/diagram/src/waypoints.ts
packages/diagram/src/worldWith.ts
<!-- done: 8 findings, files read: 20 -->
