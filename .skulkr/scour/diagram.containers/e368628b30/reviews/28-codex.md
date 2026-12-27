## A compose-only drop-parent scene throws when it finds a region
- where: packages/diagram/src/containers/canDropInto.ts:108 (diagramDropParentAt)
- scenario: A caller implements DropParentScene with roots, get, childrenOf and a composition containing only compose, as the interface permits. Inserting over an ordinary container body reaches childVerdict, which treats the object as a full composition and calls its missing decompose method. The picker should return the admitting parent.
- evidence: read
- severity: medium
- fix: 
- size: design
- cause: partial scene cast to full child-verdict reader
- confidence: sure

## Releasing a nested container counts it against its own replacement
- where: packages/diagram/src/containers/containerStencils.ts:222 (landsIn)
- scenario: A board with a one-child capacity contains a nested container holding one shape. A CanReparent policy that subtracts the supplied leaving IDs rejects Release members because it sees the incoming shape and the still-present nested container. The edit would replace the nested container with the shape and stay at capacity.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: release omits leaving IDs from the admission check
- confidence: sure

## Adding the first lane can enlarge a pool that already has room
- where: packages/diagram/src/containers/containerStencils.ts:178 (addLane)
- scenario: Draw a default two-lane rows pool 80 units tall, release both lanes, then click Add lane. The empty pool is still 80 units tall and has room for a lane, but addLane supplies a 120-unit lane and laneStackLayout.arrive grows the pool to 120. The first lane is documented to fill the existing pool.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed new-lane size also used for an empty pool
- confidence: sure

## Inserting into a visibly scrolled region uses its unscrolled position
- where: packages/diagram/src/containers/canDropInto.ts:100 (diagramDropParentAt)
- scenario: Put a container inside another container and scroll the outer one using Scene.scroll.set. Draw a stencil over the visible inner body where it does not overlap its original position. The picker composes raw poses without the scroll offset and misses the inner container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document pose fold used for visual hit testing
- confidence: sure

## Removing a lane during a boundary drag throws on the next move
- where: packages/diagram/src/containers/containerActions.ts:189 (createLaneResizeAction)
- scenario: Start resizing a lane, then remove that lane through a scene update while the pointer is down. The next move still passes the captured lane list to laneResizeFrame. Its scenePoseAdapter lookup throws SceneMembershipError on the removed lane. The resize should stop previewing once its target no longer exists.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: drag keeps a stale pool and lane snapshot without revalidation
- confidence: sure

## A lane hidden by the current view still contributes an exclusive resize target
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:173 (createLaneAffordance)
- scenario: Put a pool and one of its lanes on different layers, then use a view that paints the pool layer but omits the lane layer. The pool passes paintsLayer and laneResizable only checks scene-wide visibility. A press on the invisible lane boundary can claim the pointer and resize it.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: per-view paint gate applied only to the pool
- confidence: sure

## Lane resize interprets cross-stack motion as growth under skew
- where: packages/diagram/src/containers/containerActions.ts:182 (createLaneResizeAction)
- scenario: Shear a rows pool so its local vertical axis maps to world vector (1, 1) and its local horizontal axis remains horizontal. Drag 20 world units horizontally along a lane boundary. This is zero motion along the pool's local stack coordinate, but the projection and scale in sizeAt increase the lane height by 10.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: orthogonal projection substituted for inverse affine frame
- confidence: sure

## Double-clicking the header of a scrolled child region misses its title
- where: packages/diagram/src/containers/containerTitle.ts:28 (regionHeaderAt)
- scenario: Scroll an enclosing container vertically by 40 units, then double-click a nested container's visible 28-unit top header. Even when nodeAtPoint correctly returns the nested region, worldWith gives its unscrolled box. The header test misses the child and may select the enclosing region instead.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: document-space pose used to test a view-space hit
- confidence: sure

## A custom lane-resize commit runs after the lane becomes locked
- where: packages/diagram/src/containers/containerActions.ts:197 (createLaneResizeAction)
- scenario: Start resizing an unlocked lane, lock it before pointer-up, then finish the drag at a different size. The default scene writer checks the lock again and writes nothing, but the action still calls a supplied commitResize. DiagramView's reporting commit can send an onEditContainer lanes edit for that locked lane.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lock check is at drag start and in the default writer only
- confidence: sure

## Lane controls stay at their old positions when an enclosing container scrolls
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:78 (poolsOf)
- scenario: Place a pool in a scrollable enclosing group and scroll that group down 40 units. The pool and lanes draw 40 units higher, while poolsOf still obtains their document positions from worldWith. The add button stays at the old location, and dragging a visible lane boundary misses its resize target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affordance geometry ignores view scroll offsets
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

<!-- done: 10 findings, files read: 12 -->
