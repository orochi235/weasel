## Orthogonal routing can run into the back of a named port
- where: packages/diagram/src/routers.ts:47 (orthogonal)
- scenario: Connect the east port at (0,0) to the west port at (-100,0). The aligned shortcut draws directly west, entering both shapes, although the ports require departure east and arrival east. Nonaligned legs also discard the sign when selecting elbows.
- evidence: read
- severity: medium
- fix: packages/diagram/src/routers.ts
- size: function
- cause: port headings reduced to unsigned axes
- confidence: sure

## Layered layout drops usable compass ports on nodes with only one rank-facing port
- where: packages/diagram/src/route.ts:114 (layeredPorts)
- scenario: In a downward flow, give a source only its south midpoint port and a target only its north midpoint port. Each has the port required for the edge, but the paired test excludes both nodes from port assignment.
- evidence: read
- severity: medium
- fix: packages/diagram/src/route.ts
- size: function
- cause: port eligibility requires the opposite face too
- confidence: sure

## Router commands ignore participant locks
- where: packages/diagram/src/routerCommands.ts:79 (routerPlan)
- scenario: A host supplies a selected connector with participant.locked set for a locked layer. The scene itself reports the node unlocked. The command stays enabled and commits the router change, while Reset route checks the participant lock.
- evidence: read
- severity: medium
- fix: packages/diagram/src/routerCommands.ts
- size: function
- cause: selection drops participant lock state
- confidence: sure

## Reorder can commit a release outside its handoff region
- where: packages/diagram/src/reorder.ts:185 (createReorderAction)
- scenario: Drag a container member toward a different gap, then release outside the container with the first outside coordinate arriving on pointer-up. Only onMove tests the region, so onEnd commits the reorder using the outside coordinate instead of rejecting it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reorder.ts
- size: line
- cause: release skips the region check
- confidence: sure

## Sliding a boxed container shifts its descendants twice
- where: packages/diagram/src/reorderSlide.ts:57 (slideOthers)
- scenario: Drag a boxed container that is a member of a reorderable container. clusterReorderSlots includes its structural descendants in carries. For an ordinary body inside it, the slide shifts both the container's local pose and the body's local pose by the same amount. The body's world shift is doubled and it slips out of its preview position inside the container.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reorderSlide.ts, packages/diagram/src/reorder.ts
- size: function
- cause: world displacement applied to both ancestor and descendant local poses
- confidence: sure

## Slide preview can cover up a synchronous reorder commit
- where: packages/diagram/src/reorder.ts:202 (createReorderAction)
- scenario: Use the public slide action with a commit callback that writes the new positions to the scene immediately. The scene change happens before keep subscribes. The old overrides, including the dragged item's pointer position, can cover the committed poses until the 500 ms fallback releases them.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reorder.ts
- size: function
- cause: release subscription installed after the commit
- confidence: sure

## Reconnect preview starts from the wrong site on a multi-site port
- where: packages/diagram/src/reconnect.ts:125 (fixedEndOf)
- scenario: Give the fixed end a named port with a west primary anchor and an east alternate site, then connect it to a node to its east. The drawn edge uses the east site. Drag the other end and the preview starts at the west primary anchor because fixedEndOf resolves the affordance anchor instead of the drawn port.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reconnect.ts
- size: function
- cause: fixed-end lookup skips alternate sites
- confidence: sure

## Waypoint snapping projects diagonal port headings onto the wrong line
- where: packages/diagram/src/routeSnapSource.ts:32 (portAxes)
- scenario: Drag a route waypoint near a southeast corner port with a diagonal normal. At equal x and y distances from the port the point is already on its heading, but the snap source only considers a horizontal line and can pull the waypoint horizontally level with the port. The same issue occurs on rotated shapes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/routeSnapSource.ts
- size: function
- cause: port normal quantized to the dominant axis
- confidence: sure

## Layout writes label placement to a different label from the one it measured
- where: packages/diagram/src/routeWrites.ts:73 (routeWrites)
- scenario: Pass layoutDiagram a graph source that includes an edge and its second label but omits its first label, with both labels at mid. buildGraph reserves room using the second label. routeWrites walks the full scene in render order, assigns the reserved point to the first label, and leaves the measured second label at mid.
- evidence: read
- severity: medium
- fix: packages/diagram/src/routeWrites.ts, packages/diagram/src/graph.ts, packages/diagram/src/layoutAction.ts
- size: design
- cause: label identity discarded between graph and writeback
- confidence: sure

## Row measurement reserves one line for multiline labels
- where: packages/diagram/src/rendererMeasure.ts:18 (rendererMeasure)
- scenario: Use rendererMeasure with a body label row whose text is "Owner\nStatus". The text renderer lays out two lines, but the adapter discards the measured height and returns one line, so the body reserves too little room and the text can run into the following row. canvasMeasure also always returns one line.
- evidence: read
- severity: medium
- fix: packages/diagram/src/rendererMeasure.ts, packages/diagram/src/rowMeasure.ts
- size: function
- cause: fixed one-line height for unrestricted label text
- confidence: sure

## Files read

packages/diagram/src/ports.ts
packages/diagram/src/radial.ts
packages/diagram/src/reconnect.ts
packages/diagram/src/regionEditing.ts
packages/diagram/src/regionSync.ts
packages/diagram/src/releaseOnUnmount.ts
packages/diagram/src/rendererMeasure.ts
packages/diagram/src/reorder.ts
packages/diagram/src/reorderModel.ts
packages/diagram/src/reorderSlide.ts
packages/diagram/src/resizable.ts
packages/diagram/src/route.ts
packages/diagram/src/routeCommands.ts
packages/diagram/src/routeSnapSource.ts
packages/diagram/src/routeWrites.ts
packages/diagram/src/routerCommands.ts
packages/diagram/src/routers.ts
packages/diagram/src/rowMeasure.ts
<!-- done: 10 findings, files read: 18 -->
