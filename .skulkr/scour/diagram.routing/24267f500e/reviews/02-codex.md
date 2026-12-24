## Reconnect anchors a fixed multi-site port at its primary site
- where: packages/diagram/src/reconnect.ts:121 (fixedEndOf)
- scenario: A connector uses the alternate site of its fixed named port → dragging its other end starts the preview at the primary site, even when the resolved edge endpoint is still on the alternate site.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reconnect.ts
- size: function
- cause: primary-site lookup replaces resolved endpoint
- confidence: sure

## Orthogonal edges can enter through the back of a named port
- where: packages/diagram/src/routers.ts:47 (orthogonal)
- scenario: A source's east port and a destination's east port are horizontally aligned, with the destination on the right → the straight leg enters the destination's east port from its left, crossing the destination body and pointing the arrow outward. The final leg should approach from the east.
- evidence: read
- severity: medium
- fix: packages/diagram/src/routers.ts
- size: function
- cause: aligned shortcut and axis selection ignore facing sign
- confidence: sure

## Router commands allow a connector marked locked by the participant source
- where: packages/diagram/src/routerCommands.ts:76 (routerPlan)
- scenario: A host marks a selected straight connector locked in its participant source, with the underlying scene node unlocked → the Curved command enables and calls the commit even though Reset route respects that same participant lock.
- evidence: read
- severity: medium
- fix: packages/diagram/src/routerCommands.ts
- size: function
- cause: participant lock discarded
- confidence: sure

## Layered port selection skips an available compass port
- where: packages/diagram/src/route.ts:114 (layeredPorts)
- scenario: A node with just a south midpoint port is the source of a down-rank edge → layout omits its source port because the node has no north port, even though the edge only needs the south port.
- evidence: read
- severity: low
- fix: packages/diagram/src/route.ts
- size: function
- cause: eligibility requires both directions at every endpoint
- confidence: sure

## Sliding a framed reorder item displaces its children twice
- where: packages/diagram/src/reorderSlide.ts:56 (slideOthers)
- scenario: In a composing scene, reorder a boxed container that is itself a member of a reorderable container and contains a shape. The cluster reorder supplies both ids via carriedWith. Moving the outer member 30 units writes 30 into both its local pose and the shape's local pose, so the shape draws 60 units away instead of staying in place inside the moved box. For a rotated parent, adding the world-axis delta directly to the stored member pose also moves it along the wrong axis.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reorderSlide.ts, packages/diagram/src/reorder.ts
- size: function
- cause: world displacement added independently to stored poses
- confidence: sure

## A synchronous reorder commit keeps obsolete preview poses over the new order
- where: packages/diagram/src/reorder.ts:200 (createReorderAction)
- scenario: A slide reorder's commit synchronously updates the scene with the new item positions → finish calls the commit before keep subscribes, missing the scene change that should clear the preview. The dragged item stays at its pointer pose over the already-updated scene until another change or the 500 ms timer.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reorder.ts, packages/diagram/src/reorderSlide.ts
- size: function
- cause: release subscription installed after commit
- confidence: sure

## Reorder keeps an obsolete permission verdict through release
- where: packages/diagram/src/reorder.ts:173 (createReorderAction)
- scenario: A host's canDrop depends on current document state, as the effect editor's callbacks do. Hover over a refused gap, then change the document so the drop is allowed while keeping the drag open. Returning to that gap and releasing still refuses it. The inverse transition can call commit for a move the current predicate forbids.
- evidence: read
- severity: medium
- fix: packages/diagram/src/reorder.ts
- size: function
- cause: drop permission memoized by gap for the whole gesture
- confidence: sure

## Renderer measurement gives a multiline row one line of height
- where: packages/diagram/src/rendererMeasure.ts:18 (rendererMeasure)
- scenario: A diagram body has a label row with the string "First\nSecond", followed by another row → the renderer measures the two-line text, but the body stacks the next row after a single line because only the returned width is used.
- evidence: read
- severity: medium
- fix: packages/diagram/src/rendererMeasure.ts
- size: line
- cause: measured height discarded
- confidence: sure

## Layout can write one label's reserved position onto another label
- where: packages/diagram/src/routeWrites.ts:73 (routeWrites)
- scenario: A layout uses a participant source that lists the second of two middle labels first, or omits the first scene label. buildGraph reserves room for the first label in that source, then routeWrites applies the position to the first eligible label in scene render order. The intended label keeps its old position and a differently sized label can be inserted into its reserved gap.
- evidence: read
- severity: low
- fix: packages/diagram/src/routeWrites.ts, packages/diagram/src/graph.ts, packages/diagram/src/layout.ts
- size: design
- cause: label identity lost between planning and writing
- confidence: sure

## Route removal can fall through to an obscured connector
- where: packages/diagram/src/routeCommands.ts:77 (createRemoveWaypointAction)
- scenario: Two selected connectors have overlapping handles. The claimed handle on top is an insert handle, and the underlying handle is a removable waypoint. The handler sees the claimed insert handle, cannot remove it, then scans all the handles and deletes the obscured waypoint. A double-click on a handle that removes nothing should decline, so other features such as label editing can handle it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/routeCommands.ts
- size: function
- cause: position-based fallback overrides claimed handle identity
- confidence: sure

## Reconnect uses the registry default instead of an edge's own router for its preview
- where: packages/diagram/src/reconnect.ts:182 (createReconnectAction)
- scenario: An edge's derivePath has a private router registry with a custom router key, and the reconnect contribution uses default options. The endpoint handles follow the custom path because createEdgeEnds reads the edge's derivePath options. Dragging a handle previews a straight connector because reconnect resolves the key again without that registry, and release switches back to the custom path.
- evidence: read
- severity: low
- fix: packages/diagram/src/reconnect.ts, packages/diagram/src/edgeEndLayer.ts
- size: function
- cause: preview ignores per-edge routing options
- confidence: sure

## Curved routes can reverse at the middle of an axis-aligned waypoint jog
- where: packages/diagram/src/routers.ts:190 (through)
- scenario: A curved connector has three consecutive waypoints at (10, 20), (50, 20), and (10, 20), for example after dragging a bend back along its previous leg. At the middle waypoint the outgoing run wins, so its negative-x tangent is applied to the incoming leg too. The incoming cubic overshoots x=50 and doubles back before reaching the waypoint. A tangent derived from the two runs needs to account for their reversal.
- evidence: read
- severity: low
- fix: packages/diagram/src/routers.ts
- size: function
- cause: outgoing axis run takes precedence over opposing incoming run
- confidence: likely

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

<!-- done: 12 findings, files read: 18 -->

