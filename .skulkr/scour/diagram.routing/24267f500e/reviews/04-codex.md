## Reorder slide translates nested members twice
- where: packages/diagram/src/reorderSlide.ts:54 (slideOthers)
- scenario: Drag a reorderable container member with a shape inside it → the container and shape both receive the world-axis displacement as a local pose override, so the shape moves twice as far as the container during preview. The shape should retain its position within the container.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reorder.ts
- size: function
- cause: independent translations of carried ancestors and descendants
- confidence: sure

## Reconnect preview moves the end the user did not grab
- where: packages/diagram/src/reconnect.ts:125 (fixedEndOf)
- scenario: An edge uses a named port with alternate sites and is drawn from an alternate site nearest the opposite end. Drag the opposite handle → the stationary end of the preview jumps to the primary site because portOf always returns that site. The preview should start at the resolved attachment of the stationary end.
- evidence: read
- severity: medium
- fix: packages/diagram/src/edgeEndLayer.ts
- size: function
- cause: primary port lookup replaces resolved attachment
- confidence: sure

## Orthogonal routes can enter through the back of a port
- where: packages/diagram/src/routers.ts:55 (orthogonal)
- scenario: Connect an east port at (100, 50) to a west port at (0, 100) on a box to its left. The same-axis midpoint is x=50, so the route first goes west into its source box and approaches the destination westward from inside its box. It should leave east and arrive eastward through the west port.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: port normals reduced to unsigned axes
- confidence: sure

## An aligned leg bypasses perpendicular port headings
- where: packages/diagram/src/routers.ts:47 (orthogonal)
- scenario: Connect a north port at (100, 50) to a north port at (250, 50). The router returns the direct horizontal leg, so both ends ignore the vertical heading and the destination arrowhead points across the top edge. The route should leave north and enter from the north.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: unconditional aligned-leg shortcut
- confidence: sure

## Layout writes a region's compass port onto an endpoint inside it
- where: packages/diagram/src/routeWrites.ts:67 (routeWrites)
- scenario: Lay out an edge from a shape inside a boxed region to a shape below the region. Give the inner shape a custom port named s at its right edge and leave the connector's port automatic. buildGraph substitutes the region for the source when ranking, so the plan can name the region's south port. routeWrites writes s to the original inner endpoint, binding the edge to the custom side port even though layout never verified that port against the inner shape.
- evidence: read
- severity: medium
- fix: packages/diagram/src/graph.ts, packages/diagram/src/route.ts
- size: design
- cause: ranked endpoint identity lost before writing port names
- confidence: sure

## Route snapping misses the axis of a rotated port
- where: packages/diagram/src/routeSnapSource.ts:32 (portAxes)
- scenario: Drag a curved connector's waypoint near the normal ray of a port on a shape rotated 45 degrees. At a point 40 world units along that ray, both coordinate differences exceed the normal screen snap reach at unit zoom, so even a handle directly on the ray gets no candidate. The axis through the rotated port should be a target.
- evidence: read
- severity: low
- fix:
- size: function
- cause: port normals collapsed to horizontal or vertical
- confidence: sure

## Reorder slide keeps stale overrides after a synchronous commit
- where: packages/diagram/src/reorder.ts:204 (createReorderAction)
- scenario: Use slide mode with a commit callback that immediately writes the new order to the scene. finish invokes the callback before keep subscribes to scene changes, so the committed change is missed and the drag overrides can mask the new poses for up to 500 ms. The carried item can remain visibly under the release point before snapping into its committed slot.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reorderSlide.ts
- size: function
- cause: release subscription installed after commit
- confidence: sure

## Renderer measurement allocates a single line for multiline row text
- where: packages/diagram/src/rendererMeasure.ts:24 (rendererMeasure)
- scenario: Give a body label row the text "Pending\nReview" and size it with rendererMeasure. The text renderer lays out both lines but the row measures only one line of height, so the next row or the body boundary can overlap it. The row should reserve the height of both lines.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: measured height discarded
- confidence: likely

## Router menu disagrees with the fallback router
- where: packages/diagram/src/routerCommands.ts:72 (selectedEdges)
- scenario: Select a connector loaded with an unavailable custom router key. edge.routerOf draws it straight, yet the menu reports no active router and enables Straight as if the connector were drawn another way. The menu's checked state should reflect the same effective router as the edge.
- evidence: read
- severity: low
- fix:
- size: function
- cause: menu compares raw keys instead of resolved router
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
<!-- done: 9 findings, files read: 18 -->
