## Insert targeting can choose a container that is clipped out at the pointer
- where: packages/diagram/src/containers/canDropInto.ts:87 (diagramDropParentAt)
- scenario: Put a diagram container under a core group with a clip and let the container's body extend past the clip. Insert a stencil in the clipped-out portion. The loop sees the container's world box and admits the insert as its child even though the renderer clips that part and no container is painted there. The insert should land in the visible region at the pointer or at the top level.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: world-box test ignores ancestor clips
- confidence: sure

## Restack lock checks can block edits in a pool with no stack layout
- where: packages/diagram/src/containers/containerStencils.ts:151 (restackLocked)
- scenario: In the layout-free pool supported by the lanesOf fixture in containers.scene.test.ts, lock a lane that is offset from the standard stack and append a lane with addLane. The existing lane would stay at its authored position since the pool has no layout, but the stack prediction flags it as moved and addLane returns null.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: lock check predicts a stack independent of the active layout
- confidence: sure

## A locked pool title blocks removing the only lane even when the title stays put
- where: packages/diagram/src/containers/containerStencils.ts:142 (restackLocked)
- scenario: Make a titled pool with one lane and lock only the pool title. Release the lane. The pool stays at the same size because laneStackLayout.depart returns no new bounds for an empty stack, and its title already has the correct pose. Release members is nevertheless unavailable because the lock check treats the title as a write in every case. Adding the first lane to a sufficiently large empty pool has the same problem.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/laneStack.ts
- size: function
- cause: unconditional lock check for an unchanged title
- confidence: sure

## Resizing a rotated pool can separate later lanes from their members in a world-pose scene
- where: packages/diagram/src/containers/containerActions.ts:134 (laneResizeFrame)
- scenario: Use IDENTITY_POSE_COMPOSITION as in the container scene tests, rotate a two-row pool a quarter turn, and resize the first row with a shape in the second. grownFrom moves the pool's stored x and y to preserve its drawn start, and moveLane applies that extra offset to the second lane through nextBox. carriedDescendants applies only the stack-axis delta to the shape. The preview and pose writes change the shape's offset from its lane despite the resize promising to carry it.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: descendant displacement omits the pool origin adjustment
- confidence: sure

## Adding at an explicit lane index can insert before the wrong lane in a restored pool
- where: packages/diagram/src/containers/containerStencils.ts:206 (addLane)
- scenario: Restore a pool with two overlapping rows, as can happen with stored poses that precede the current stack layout. Give the first row y=0 and height=120 and the second y=55 and height=120. Their centers are 60 and 115. addLane(scene, poolId, 1) gives the new lane a center of 55 by using the second row's start as its sorting key. The layout sorts it ahead of both rows, even though index 1 calls for it between them. The theme write also uses index 1 to decide which existing lanes changed places.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: insertion boundary is used as a midpoint sort key
- confidence: sure

## Adding a lane can restack a locked lane whose saved transform differs from the stack
- where: packages/diagram/src/containers/containerStencils.ts:155 (restackLocked)
- scenario: Restore a pool as in the existing lock tests for off-stack saved poses, but give the first lane a small rotation while leaving its stored x, y, width and height at the expected values. Lock that lane and add one at the end. The preflight sees all four box fields match and allows the add. The stack produces an upright pose for the locked lane, which is a pose write the preflight should refuse.
- evidence: read
- severity: low
- fix: 
- size: line
- cause: lock check ignores rotation and affine transform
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

<!-- done: 6 findings, files read: 12 -->
