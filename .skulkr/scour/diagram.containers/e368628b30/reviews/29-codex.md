## Removing a lane during a boundary drag makes the next pointer move throw
- where: packages/diagram/src/containers/containerActions.ts:189 (createLaneResizeAction)
- scenario: Start resizing the first of two lanes, then reconcile the scene with the second lane removed before the next pointer move. The drag retains the old lane list and asks laneResizeFrame to read the deleted lane through scenePoseAdapter, which throws SceneMembershipError. The action should discard or refresh the drag when its stack changes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerActions.ts
- size: function
- cause: stale drag snapshot
- confidence: sure

## A controlled resize can report an edit after its lane becomes locked
- where: packages/diagram/src/containers/containerActions.ts:196 (createLaneResizeAction)
- scenario: Begin a lane resize in DiagramView with onEditContainer, then lock the lane or a member carried by a later lane before releasing the pointer. The action calls the custom commit anyway, and regionEditing's laneResizeReports emits the edit because it checks only whether the pool and lane still exist in poolsOf. The same gesture with the scene-writing commit refuses the locked edit.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerActions.ts
- size: function
- cause: eligibility checked only at drag start
- confidence: sure

## Releasing a container into its parent ignores the slot the container vacates
- where: packages/diagram/src/containers/containerStencils.ts:222 (landsIn)
- scenario: Give a parent a capacity of one direct member with canReparent, then release its only child container, which holds one shape. The predicate receives the incoming shape without the outgoing container in leaving, so the Release members command is disabled even though the final count is still one.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerStencils.ts
- size: function
- cause: departing child omitted from drop verdict
- confidence: sure

## Adding the first lane can grow an empty pool that should keep its size
- where: packages/diagram/src/containers/containerStencils.ts:178 (addLane)
- scenario: Shrink a two-row pool's lanes to 40 each, release both lanes, then click Add lane. The empty pool keeps the last lane's 40-unit size on departure. The add seeds a 120-unit lane and laneStackLayout.arrive increases the pool to 120, although addLane promises to fill an empty pool at its existing size.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerStencils.ts
- size: function
- cause: first lane takes the ordinary insertion size
- confidence: sure

## A drop-parent scene with the documented compose-only interface throws on a valid hit
- where: packages/diagram/src/containers/canDropInto.ts:108 (diagramDropParentAt)
- scenario: Supply a DropParentScene façade over a diagram scene that exposes roots, childrenOf, get and composition with only compose, as the public interface allows. Hit an unlocked container body. The cast to ChildReader sends the façade to childVerdict, which calls frameInverts and tries to invoke its missing decompose method. The query should work with the declared façade, or its type should require the full composition contract.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/canDropInto.ts
- size: design
- cause: unchecked cast to full pose composition
- confidence: sure

## Stencil parent picking tests a nested region where it was before scrolling
- where: packages/diagram/src/containers/canDropInto.ts:100 (diagramDropParentAt)
- scenario: Scroll an outer container through Scene.scroll so an inner container is visibly displaced, then draw a stencil in the visible inner body away from its old bounds. Parent picking folds the inner pose through the unscrolled outer pose and misses it, placing the stencil in the outer container or at the top level.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/canDropInto.ts
- size: function
- cause: scroll offset omitted from child frame
- confidence: sure

## Header double-click misses a container moved on screen by scrolling
- where: packages/diagram/src/containers/containerTitle.ts:26 (regionHeaderAt)
- scenario: Scroll an outer container enough to displace its nested container's header by more than the header depth, then double-click the visible inner header. nodeAtPoint finds the visible region, but worldWith supplies the document pose and the header test misses the inner title.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerTitle.ts
- size: function
- cause: picking and header geometry use different frames
- confidence: sure

## The add button inserts a lane into a singular pool that cannot lay it out
- where: packages/diagram/src/containers/containerStencils.ts:173 (addLane)
- scenario: Flatten a pool with the singular transform used in the indexed-add regression test, then call addLane with no index. In the unlocked case the singular check is skipped, localizeInScene leaves the failed conversions in world coordinates, and the pool's layout turn cannot arrange the lane. The ordinary append should refuse a singular pool as the indexed insertion does.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerStencils.ts, packages/diagram/src/containers/laneBoundaryLayer.ts
- size: function
- cause: singular-frame guard only covers indexed insertion
- confidence: sure

## Lane boundaries intercept presses on layers excluded from the current view
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:170 (createLaneAffordance)
- scenario: Put a lane on a separate scene layer from its pool and filter that layer out in one view while leaving it visible in the scene. The pool layer passes paintsLayer, and laneResizable sees an unlocked, scene-visible lane. The view still gets an exclusive lane-boundary hit over content it does not paint.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/laneBoundaryLayer.ts
- size: line
- cause: view filter checks only the pool layer
- confidence: sure

## Dragging along a skewed lane boundary changes the lane size
- where: packages/diagram/src/containers/containerActions.ts:182 (createLaneResizeAction)
- scenario: Use a row pool with an affine shear such that one local y unit maps to world (1, 1) and one local x unit maps to (1, 0). Moving the pointer horizontally along the boundary by 20 world units changes the size by 10 stored units. Its local y coordinate stayed fixed, so the boundary should stay at its original depth.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerActions.ts
- size: function
- cause: dot product assumes orthogonal axes
- confidence: sure

## A custom pool header can overlap the lanes the layout claims to keep past it
- where: packages/diagram/src/containers/laneStack.ts:55 (stackedLanes)
- scenario: Use laneStackLayout with axis y and a pool trait with a 32-unit top header. The layout honors that header when computing the drop body, but lays the first lane out at bounds.y, overlapping all 32 units. A top header is permitted by ContainerHeader and the layout's own axis marker keeps this pool stacking rows.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/laneStack.ts, packages/diagram/src/containers/containerStencils.ts, packages/diagram/src/containers/containerActions.ts
- size: design
- cause: sizing and positioning assume the header is perpendicular to the stack
- confidence: sure

## Scrolling a pool's ancestor changes where a newly added lane is ordered
- where: packages/diagram/src/containers/containerStencils.ts:111 (poolBox)
- scenario: Put a 240-unit row pool with two equal lanes inside a scrollable scene frame and scroll the ancestor down by 150. On append, poolBox gets the pool's shown pose through scenePoseFrame and uses it to construct the new lane's world midpoint. localizeInScene then rebases against the document pose, so the new lane's stored midpoint is 90 and the stack orders it between the existing midpoints of 60 and 180. An append should still go last. The same mismatch can move a lane the preflight treated as staying put.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerStencils.ts
- size: function
- cause: shown coordinates localized against document frames
- confidence: sure

## A quarter-turn leaves the boundary cursor pointing along the wrong axis
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:171 (createLaneAffordance)
- scenario: Rotate a row pool by 90 degrees, as in the rotated lane resize tests, then hover its now-vertical boundary. The drag resizes horizontally but the cursor is row-resize, which indicates vertical motion.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/laneBoundaryLayer.ts
- size: function
- cause: cursor based on stored axis
- confidence: sure

## Files read

packages/diagram/src/containers/canDropInto.ts
packages/diagram/src/containers/containerActions.ts
packages/diagram/src/containers/containerLayout.ts
packages/diagram/src/containers/containerStencils.ts
packages/diagram/src/containers/containerTitle.ts
packages/diagram/src/containers/index.ts
packages/diagram/src/containers/laneBoundaryLayer.ts
packages/diagram/src/containers/laneStack.ts
packages/diagram/src/containers/layouts.ts
packages/diagram/src/containers/regionSpecs.ts
packages/diagram/src/containers/titlePose.ts
packages/diagram/src/containers/trait.ts

<!-- done: 13 findings, files read: 12 -->
