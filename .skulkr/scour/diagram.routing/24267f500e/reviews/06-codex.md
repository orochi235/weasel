## Reordering a container applies the preview displacement twice to its descendants
- where: packages/diagram/src/reorderSlide.ts:57 (slideOthers)
- scenario: Drag a boxed container containing a shape in a slide reorder. The box and shape are both in the carried set, so both local poses get the same displacement. World composition also carries the shape with its parent, moving the shape twice as far as the box.
- evidence: read
- severity: medium
- size: function
- cause: world displacement added to both parent and child poses
- confidence: sure

## Releasing outside the reorder region can still commit a reorder
- where: packages/diagram/src/reorder.ts:191 (finish)
- scenario: Drag inside the reorder region toward a different gap, then release outside the region without an intervening move there. The terminal coordinates choose a reorder gap and commit even though the release is outside the configured region.
- evidence: read
- severity: medium
- size: line
- cause: region check only on move
- confidence: sure

## Layered routing drops a usable compass port when the opposite port is absent
- where: packages/diagram/src/route.ts:114 (layeredPorts)
- scenario: Lay out a downward edge whose source declares a south compass port and a west port, with no north port. The source's south port is valid for this edge, but the layout omits it. The layered planner's per-face check in level.ts accepts that same south port.
- evidence: read
- severity: medium
- size: function
- cause: eligibility requires both opposing faces instead of the face used by the edge
- confidence: sure

## Orthogonal routing can enter and leave through the inside of the endpoint shapes
- where: packages/diagram/src/routers.ts:47 (orthogonal)
- scenario: Connect the west port of a left-hand box to the east port of a right-hand box on the same horizontal line. The router draws a single segment through both boxes, leaving to the east and arriving from the west. It should leave west and approach the other port from the east. With vertically offset boxes the elbow path likewise selects axes without checking their signs.
- evidence: read
- severity: medium
- size: function
- cause: aligned fast path and elbow planning ignore signed endpoint headings
- confidence: sure

## Router commands ignore locks supplied by the participant source
- where: packages/diagram/src/routerCommands.ts:79 (routerPlan)
- scenario: Supply a selected straight edge as a participant with locked true and an otherwise unlocked scene node, then invoke Curved. The command is enabled and runs the commit. Reset route and the editing affordances honor the same participant lock.
- evidence: read
- severity: medium
- size: function
- cause: selectedEdges drops participant lock information
- confidence: sure

## Unknown router keys disagree with the router shown as active
- where: packages/diagram/src/routerCommands.ts:72 (selectedEdges)
- scenario: Open an edge with a saved router key from an unavailable extension. With the default registry the edge draws straight, but Straight is inactive and enabled because the menu compares the saved key directly.
- evidence: read
- severity: low
- fix: packages/diagram/src/routerCommands.ts, packages/diagram/src/contribution.ts
- size: design
- cause: command state bypasses router resolution
- confidence: sure

## Reconnect preview can use a different router from the edge
- where: packages/diagram/src/reconnect.ts:182 (createReconnectAction)
- scenario: Build an edge with a custom router in its derivePath options and install the reconnect contribution without repeating that registry. The edge and its handles honor the local registry through createEdgeEnds, but the drag overlay falls back to straight. On release the connector returns to the custom routing.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reconnect.ts, packages/diagram/src/edgeEndLayer.ts
- size: function
- cause: the drag resolves the router again from contribution options alone
- confidence: sure

## Reconnect starts the preview at the primary site of a multi-site port
- where: packages/diagram/src/reconnect.ts:121 (fixedEndOf)
- scenario: Give a diamond's named exit a top primary site and a bottom alternate site, then connect it to a shape below so the drawn edge uses the bottom. Start dragging the other end near its existing position. The fixed end of the preview jumps to the top because portOf always reads the primary site.
- evidence: read
- severity: medium
- size: function
- cause: preview uses the connect affordance's port position instead of resolving the edge's port site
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

<!-- done: 8 findings, files read: 18 -->
