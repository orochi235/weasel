## Dragging along a segment can rewrite its route
- where: packages/diagram/src/waypointAction.ts:118 (waypointsAt)
- scenario: With snapping bypassed, drag the middle handle of an automatically bent orthogonal edge horizontally along its horizontal leg. The pointer moves, so the initial guard passes, but the perpendicular offset is zero. The action still converts the drawn elbows into authored waypoints and commits them, freezing an automatic route despite no movement across the segment's axis.
- evidence: read
- severity: medium
- size: line
- cause: no-op detection uses both pointer axes
- confidence: sure

## Short single-segment drags collapse the shifted leg to one point
- where: packages/diagram/src/waypoints.ts:138 (dragSegment)
- scenario: Slide a horizontal edge whose entire length is at most twice JOG, as can happen between adjacent boxes. Both endpoint jogs reach the midpoint. The shifted endpoints coincide, leaving an out-and-back spike in the proposed polyline and only one shifted waypoint after simplification instead of a displaced horizontal leg. The same midpoint calculation affects pinSegment.
- evidence: read
- severity: medium
- size: function
- cause: endpoint stubs consume the entire segment
- confidence: sure

## Route drag release can overwrite a route changed during the gesture
- where: packages/diagram/src/waypointAction.ts:174 (createRouteEditAction)
- scenario: Start dragging the first bend of a two-bend edge, then let a controlled DiagramView receive new specs that move the second bend on the same edge ID. Release the drag. The current edge passes the release checks, but the edit is recomputed from the press-time stops and restores the old second bend. Release should preserve the new route or cancel the stale gesture.
- evidence: read
- severity: medium
- size: function
- cause: live eligibility does not validate captured route geometry
- confidence: sure

## Straightening can create a jog in a straight orthogonal route
- where: packages/diagram/src/waypoints.ts:196 (removeSegment)
- scenario: An orthogonal edge with horizontal stops at x = 0, 20, 40, 60, 80 and y = 0 shows a bar on every segment. Double-click the bar from x = 20 to 40. The next segment is also horizontal, so the calculated x difference of -20 is passed to dragSegment as a y offset, pulling the next run off the line. A straight run has no jog to straighten.
- evidence: read
- severity: medium
- size: function
- cause: assumes adjacent segments alternate axes
- confidence: sure

## Pinning a later visit to a bend can drop an earlier authored stop
- where: packages/diagram/src/waypoints.ts:169 (pinSegment)
- scenario: An avoid connector with a route that revisits a point can be made by authoring stops A, B, A and routing onwards. Slide the segment leaving the second A. Coordinate-only matching treats both stops at A as one location and removes both, although the earlier A is unrelated to the edited segment and should remain in route order.
- evidence: read
- severity: low
- size: function
- cause: coordinate equality substitutes for ordered stop identity
- confidence: sure

## Layout reports use rigid coordinates for specs built with another composition
- where: packages/diagram/src/sceneSync.ts:86 (diagramLayoutOf)
- scenario: Build a diagram with a scaled container through the documented composition option, then read its child positions with diagramLayoutOf for persistence. The child's pose is local under that composition, but the report interprets it under rigid composition. The saved position differs from where the same specs draw.
- evidence: read
- severity: medium
- size: design
- cause: report hardcodes the default pose composition
- confidence: sure

## A port-only layout update reports authored waypoints as layout output
- where: packages/diagram/src/sceneSync.ts:57 (routeOf)
- scenario: Keep an edge's manually set waypoints while a layout run changes an automatically assigned port. The scene subscriber detects the port change and returns the authored points in EdgeRoute.waypoints, which the callback contract identifies as data to save in routed. diagramLayoutOf already emits empty waypoints for the same port-only report.
- evidence: read
- severity: low
- size: function
- cause: route snapshots do not track waypoint ownership
- confidence: sure

## Tree layout can assign a node before the depth-first walk reaches it
- where: packages/diagram/src/tree.ts:66 (forestOf)
- scenario: In graph order R, A, B with edges R→A, R→B and A→B, the documented depth-first walk through A should claim B as A's child. The implementation claims both of R's outgoing neighbors before visiting A, so B stays beside A at depth one rather than below A at depth two.
- evidence: read
- severity: low
- size: function
- cause: siblings are claimed before descending
- confidence: sure

## Stencil rows can land off the body inside a rotated container
- where: packages/diagram/src/stencil.ts:96 (stencilInsertOps)
- scenario: Draw a multi-row stencil inside a container rotated 90 degrees. The insertion tool decomposes the drag box into the container frame, giving the stencil a compensating rotation. buildBody lays out row centers on the unrotated box and copies the angle to the row poses without rotating their centers. Localizing those poses preserves the misplaced centers, so rows can appear beside the body instead of stacked within it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/buildBody.ts
- size: function
- cause: row centers are laid out in a different frame from the body
- confidence: sure

## Waypoints stay behind when one endpoint is a fitted cluster
- where: packages/diagram/src/waypointFollower.ts:53 (followers)
- scenario: Connect a fitted cluster box to an external node with an authored bend. Translate the cluster's members and the external node together. The box derives its position from its members and moves by the same offset as the external node, but worldWith reads its unchanged stored pose on both sides. The follower concludes only one end translated and leaves the bend behind.
- evidence: read
- severity: medium
- fix: packages/diagram/src/worldWith.ts, packages/diagram/src/waypointFollower.ts
- size: design
- cause: compares stored poses for derived endpoints
- confidence: sure

## The stencil insert dep reports success after a rejected batch
- where: packages/diagram/src/stencilTool.ts:140 (useStencilInsert)
- scenario: Configure the stencil insert layer to a layer absent from the current scene and draw with the stencil tool. The built ops request insertion on that layer. When the scene rejects the batch, the dep still returns the minted ID, so the insert action takes its success path, including skipping restoration of the prior selection.
- evidence: read
- severity: medium
- size: line
- cause: commit result discarded
- confidence: sure

## Self-loop routing can miss a valid pair of sides
- where: packages/diagram/src/selfLoop.ts:51 (selfLoop)
- scenario: A custom participant exposes three ports with unit normals east, northeast and southeast. Create a self-edge without named ports. The east port wins the initial ranking, but neither diagonal qualifies as across from east, so selfLoop returns null. The northeast and southeast ports are perpendicular and can make a loop, so the router should try that pair before falling back to ordinary endpoint resolution.
- evidence: read
- severity: low
- size: function
- cause: fixes the first side before checking for a compatible second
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

<!-- done: 12 findings, files read: 20 -->
