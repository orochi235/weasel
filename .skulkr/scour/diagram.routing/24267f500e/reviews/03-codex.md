## Orthogonal connectors can leave and enter through the backs of their ports
- where: packages/diagram/src/routers.ts:54 (orthogonal)
- scenario: Connect the east port at (100, 50) to the west port at (0, 100) with no waypoints. Both normals are reduced to "horizontal", so the first leg goes west to x=50, into the source, and the last leg reaches the target from its east, through the target. The route should leave east and approach from the west.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: port axes discard facing signs
- confidence: sure

## An aligned orthogonal connector bypasses perpendicular port normals
- where: packages/diagram/src/routers.ts:47 (orthogonal)
- scenario: Connect two side-by-side boxes using their north ports at the same height. The aligned shortcut draws directly from one port to the other along their top edges, with a horizontal arrowhead. It should leave north and approach the second port from above.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: aligned-stop shortcut ignores port axes
- confidence: sure

## Router commands ignore participant locks when planning edits
- where: packages/diagram/src/routerCommands.ts:79 (routerPlan)
- scenario: Supply the action with a selected straight connector whose participant has locked: true and whose scene node is unlocked, for example a lock supplied by the host's participant source. The Orthogonal action is enabled and invokes the commit. The same participant is treated as locked by Reset route when it has waypoints.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: selection projection drops the participant lock
- confidence: sure

## Reconnecting an edge that becomes locked during the drag throws on release
- where: packages/diagram/src/reconnect.ts:100 (commitReconnectToScene)
- scenario: Start dragging an unlocked connector end, lock the connector through a scene edit before releasing, then drop on a valid new port. The action still invokes the default commit, which tries to edit the locked node and hits the scene's lock refusal. The drag should decline the edit on release.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: edge lock checked at handle acquisition only
- confidence: sure

## Multiline label rows are measured at one line high
- where: packages/diagram/src/rendererMeasure.ts:23 (rendererMeasure)
- scenario: Build a body with a label row containing "Design\nReview" and pass rendererMeasure. The renderer lays out two lines, but the row, body floor, and next row's position are computed using a single line of height, so the text can spill into the next row. The height should cover both lines.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: measured text height discarded
- confidence: sure

## Rotated port normals produce snap guides off the port's axis
- where: packages/diagram/src/routeSnapSource.ts:29 (portAxes)
- scenario: Rotate a shape with an east port by 45 degrees and drag a route bend near that port's diagonal. The source substitutes a horizontal or vertical line, so it misses a bend close to the diagonal and can snap to a point far from it. The port-facing target should follow its resolved normal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dominant-axis quantization of resolved normals
- confidence: sure

## A single valid compass port is ignored when the opposite compass port is absent
- where: packages/diagram/src/route.ts:113 (layeredPorts)
- scenario: In a downward layered layout, give a source a custom south midpoint and a west port, with no north port. A forward edge should name the south midpoint, but the node fails the two-port eligibility test and its outgoing end goes unnamed.
- evidence: read
- severity: low
- fix:
- size: function
- cause: opposite faces share one eligibility flag
- confidence: sure

## Slide reorder retains stale pose overrides after a synchronous commit
- where: packages/diagram/src/reorder.ts:200 (createReorderAction)
- scenario: Use slide reorder with a commit callback that updates the scene immediately. The callback publishes the new poses before keep subscribes. The old drag overrides still win over the committed positions until another scene change or the 500 ms timeout, so the dragged item can hang under the release point and then jump to its slot.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reorderSlide.ts
- size: function
- cause: scene subscription starts after commit
- confidence: sure

## Slide reorder moves descendants twice when carrying a boxed container
- where: packages/diagram/src/reorderSlide.ts:58 (slideOthers)
- scenario: In a reorderable container, drag a nested boxed container holding a child with a stored local pose. The cluster reorder contribution supplies both parent and child in carries. The preview adds the drag delta to both local poses, so the child inherits the parent's motion and also moves by its own delta. It should keep its position inside the carried container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: carried descendants receive the same local override as their moving frame
- confidence: sure

## A reorder can commit on a release outside its handoff region
- where: packages/diagram/src/reorder.ts:185 (createReorderAction)
- scenario: Drag an item within its container and release at a different world point outside the container without an intervening move there. The move handler alone checks the region, and the end handler uses the outside point to choose and commit a gap. The outside release should not commit a reorder.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: drop does not recheck region eligibility
- confidence: sure

## Reconnect starts its preview from the primary site of a fixed multi-site port
- where: packages/diagram/src/reconnect.ts:125 (fixedEndOf)
- scenario: A connector leaves a diamond's named exit from its bottom alternative site. Drag its other end toward a nearby target farther below the diamond. The preview jumps to the exit's primary site because portOf always returns that site, even though the rendered edge uses the bottom alternative for that direction.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reconnect resolves the fixed port independently of the routed endpoint
- confidence: sure

## A drop approved earlier in a drag can commit after the target becomes invalid
- where: packages/diagram/src/reorder.ts:176 (createReorderAction)
- scenario: Supply canDrop that reads the destination's current accepting state. Land over an accepting gap, then have the host disable that destination while the pointer stays there. Releasing still calls commit because landing reuses the first verdict for that gap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: per-gap validation cache reused for final commit
- confidence: sure

## A connector drawn straight with an unknown router has no active router command
- where: packages/diagram/src/routerCommands.ts:72 (selectedEdges)
- scenario: Open a diagram whose edge names a custom router that is unavailable in this host. The edge renderer falls back to straight, but the Straight menu action is inactive and enabled as though the connector were currently on another router. The menu's documented active state should agree with the router in use.
- evidence: read
- severity: low
- fix:
- size: design
- cause: commands compare stored router keys without the renderer's registry and fallback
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

<!-- done: 13 findings, files read: 18 -->
