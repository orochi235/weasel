## Releasing a container into a full parent omits the slot the release frees
- where: packages/diagram/src/containers/containerStencils.ts:244 (releasePlan)
- scenario: A host uses the supported leaving-children argument to enforce a one-member limit. A parent holds one container, which itself holds one shape. Releasing the inner container would replace it with the shape, but the capacity callback sees the inner container as staying and refuses the release.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerStencils.ts
- size: function
- cause: the release's admission check omits the departing container
- confidence: sure

## A pool header along the stack axis overlaps its first lane
- where: packages/diagram/src/containers/laneStack.ts:55 (stackedLanes)
- scenario: Give a row pool a top header of depth 32 through its container trait. Its drop region excludes the first 32 pixels, but stacking begins at the pool's top and sizes lanes against the full height. The first lane occupies the header and can cover its title or intercept its input. The stack should start past the header and fit the body.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/regionSpecs.ts, packages/diagram/src/containers/containerActions.ts
- size: design
- cause: stacking accounts for the header only in the cross-axis dimensions
- confidence: sure

## A lane drag can commit a resize after the lane becomes locked
- where: packages/diagram/src/containers/containerActions.ts:193 (createLaneResizeAction)
- scenario: Start a lane boundary drag in a controlled DiagramView, lock the lane or its title before releasing, then release after moving the pointer. The action still calls the custom commit and regionEditing reports the resize. The default scene-writing commit rechecks locks and rejects that same resize. The preview also keeps offering poses after the lock changes.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerActions.ts
- size: function
- cause: gesture eligibility is captured at press and custom commits bypass the default guard
- confidence: sure

## Adding the first lane grows an empty pool that already has room
- where: packages/diagram/src/containers/containerStencils.ts:178 (addLane)
- scenario: Build a row pool 80 units tall with an empty lane list, then click Add lane. The new lane is seeded at 120 units and laneStackLayout.arrive grows the pool to 120. The documented first-add behavior is to keep the existing pool size and fill it with the new lane. An 80-unit lane satisfies the 40-unit minimum.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerStencils.ts
- size: line
- cause: the normal new-lane size is used for the empty-pool case
- confidence: sure

## Appending to a singular pool inserts a lane that its layout cannot place
- where: packages/diagram/src/containers/containerStencils.ts:173 (addLane)
- scenario: Flatten a pool with the same singular transform used by the existing flattened-pool test, then append rather than passing index 0. The append skips the failed inverse check because it has no following lane. localizeInScene retains the would-be world pose when the inverse fails, and the layout pass cannot arrange the pool. The edit returns a lane id and records an insertion even though it cannot place that lane in the stack. Adding before an existing lane correctly refuses the same singular pool.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/laneBoundaryLayer.ts
- size: function
- cause: singular-frame validation is conditional on inserting before another lane
- confidence: sure

## A lane on a layer filtered out of the view can still intercept a boundary drag
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:173 (createLaneAffordance)
- scenario: Put a pool on a layer painted in the current view and one of its lanes on a layer filtered out by that view. The scene still sees the lane as visible, so the affordance emits an exclusive boundary hit for a lane the view does not paint. A drag across the invisible boundary can resize it.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/laneBoundaryLayer.ts
- size: line
- cause: the view's layer filter is checked for the pool alone
- confidence: sure

## Overlapping containers on different layers can send an insert behind the visible container
- where: packages/diagram/src/containers/canDropInto.ts:108 (diagramDropParentAt)
- scenario: Two sibling containers on different layers overlap. The upper-layer container comes first in root order, and both admit an insert. The tree walk replaces that candidate with the lower-layer sibling it visits later, even though core paints the upper layer last. Stencil insertion can therefore put the new shape behind the container the user sees at the pointer.
- evidence: read
- severity: medium
- fix: packages/diagram/src/itemDropTarget.ts, packages/diagram/src/stencilTool.ts
- size: function
- cause: tree traversal order substitutes for layer-major paint order
- confidence: sure

## A turned lane boundary still displays the unturned resize cursor
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:171 (createLaneAffordance)
- scenario: Rotate a row pool 90 degrees. Its lane edges draw vertically and the resize gesture measures horizontal movement, but the hit advertises row-resize, which indicates vertical movement. A quarter-turn column pool gets the inverse mismatch.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/laneBoundaryLayer.ts
- size: line
- cause: cursor uses the local stack axis instead of the drawn direction
- confidence: sure

## A drag parallel to a sheared lane boundary resizes the lane
- where: packages/diagram/src/containers/containerActions.ts:182 (createLaneResizeAction)
- scenario: Apply a horizontal shear to a row pool so its horizontal boundary stays horizontal while the local stack axis becomes diagonal, for example a transform of [1, 0, 1, 1]. Drag the boundary horizontally along its own line. The dot product against the diagonal stack direction changes the lane size and shifts the line vertically, even though the pointer moved zero units along the stack axis in the pool's coordinates.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/containerActions.ts
- size: function
- cause: orthogonal projection substitutes for an inverse affine transform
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

<!-- done: 9 findings, files read: 12 -->
