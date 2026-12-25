## Dragging along an orthogonal segment can rewrite its route
- where: packages/diagram/src/waypointAction.ts:118 (waypointsAt)
- scenario: Drag a horizontal segment horizontally with snapping suppressed. The nonzero x displacement passes the early guard, then the zero y offset still turns automatic elbows into authored waypoints or pins the segment under avoid. A drag with no displacement across the segment should leave ownership and waypoints alone.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: zero check uses both axes before projection
- confidence: sure

## Pinning a short single-segment avoid route creates coincident waypoints
- where: packages/diagram/src/waypoints.ts:165 (pinSegment)
- scenario: Slide a straight avoid edge whose entire length is at most twice JOG. Both port stubs consume half the segment, so their shifted tips coincide and the stored pair cannot describe a displaced segment. Leave room between the stub tips for the segment being pinned.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: endpoint jogs can consume the entire segment
- confidence: sure

## Waypoint following ignores reparenting with an unchanged local pose
- where: packages/diagram/src/waypointFollower.ts:70 (movedBy)
- scenario: Finish a transform that reparents a group holding both endpoints under a translated frame while retaining the group's local pose. The early continue discards the new parent and the route stays in its old world position even though both endpoints translated together.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: change detection compares pose alone
- confidence: likely

## Layout reports use the wrong coordinate frame for custom composition
- where: packages/diagram/src/sceneSync.ts:86 (diagramLayoutOf)
- scenario: Build a nested diagram with the supported DiagramSceneOptions.composition override, then persist the reported moves. The report folds local poses through rigid composition even when the build used a different composition, so the saved positions differ from the rendered positions.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: hard-coded composition in report API
- confidence: sure

## A port-only layout change can report an authored route as layout output
- where: packages/diagram/src/sceneSync.ts:57 (routeOf)
- scenario: An edge has manual waypoints and layout changes one automatic port. The live report includes the manual waypoints in the payload documented for storage in routed. If the host follows that contract, clearing the manual waypoints later can resurrect the old manual route from routed. The initial diagramLayoutOf report filters those same authored waypoints out.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: live route snapshot loses ownership
- confidence: sure

## The divider uses the wrong axis for a full-width side header
- where: packages/diagram/src/shape.ts:117 (dividerPath)
- scenario: Resize a container with a left header until its width equals or falls below the header size. headerBox clamps the header to the full width. dividerPath then draws a horizontal line along the bottom instead of the vertical boundary at the header's right edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: divider infers header side from clipped width
- confidence: sure

## Self-loop selection can discard a usable pair of ports
- where: packages/diagram/src/selfLoop.ts:51 (selfLoop)
- scenario: Give a node three outward-facing ports with unit normals at angles 0, +50, and -50 degrees, then connect it to itself without naming ports. The east-facing port wins first and has no candidate below the absolute dot threshold of 0.5. The other two ports have a dot product of about -0.17 and qualify as a pair, yet the function returns null.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ranks the first port before checking pair eligibility
- confidence: sure

## Dragging an avoid segment can reorder existing waypoints on a crossing route
- where: packages/diagram/src/waypoints.ts:168 (pinSegment)
- scenario: Author a route that crosses a later waypoint before its actual stop, with another waypoint between those two visits. Slide an avoid segment between the visits. The later waypoint is classified using its first occurrence anywhere in drawn and can move from after the segment to before it, reversing the authored stop order.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: waypoint lookup ignores the ordered stop sequence
- confidence: sure

## Coincident stops produce an insertion handle on top of a waypoint
- where: packages/diagram/src/waypoints.ts:84 (routeHandles)
- scenario: Drag a vertex on a straight edge onto the next waypoint, using the supported neighbor snap. The resulting zero-length leg gets a hollow insertion handle at exactly the same point as both vertex handles, although there is no leg there to insert into.
- evidence: read
- severity: low
- fix:
- size: function
- cause: insertion handles include zero-length legs
- confidence: sure

## A node reached indirectly can be assigned to the wrong tree parent
- where: packages/diagram/src/tree.ts:58 (forestOf)
- scenario: Give A outgoing edges to B and C and B an edge to C, with B ordered before C. The documented depth-first walk reaches C through B. The implementation claims all of A's children before visiting B, so C is laid out beside B instead of one rank below it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: siblings are claimed before descending
- confidence: sure

## Deleting or rerouting waypoints during a drag can be overwritten on release
- where: packages/diagram/src/waypointAction.ts:173 (createRouteEditAction)
- scenario: Start dragging a vertex, then reconcile the controlled diagram with a replacement route for that edge before releasing the pointer. Release checks whether the edge still exists and is editable, but calculates from the press-time route and replaces the new waypoints with the obsolete list plus the dragged vertex.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: commit validates edge eligibility without validating captured route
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

<!-- done: 11 findings, files read: 20 -->
