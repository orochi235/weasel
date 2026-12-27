## Release checks destination capacity without crediting the container it removes
- where: packages/diagram/src/containers/containerStencils.ts:222 (landsIn)
- scenario: Outer contains a single inner container, which holds one shape. A canReparent capacity policy allows one child in Outer and credits the leaving IDs. Releasing Inner would replace it with the shape in the same edit, but the verdict receives only the incoming shape and denies the release.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: omitted leaving set
- confidence: sure

## Appending a lane to a flattened pool stores unlocalized poses
- where: packages/diagram/src/containers/containerStencils.ts:171 (addLane)
- scenario: Use the flattened pool from containers.scene.test.ts, with the pool translated away from the origin, and call addLane without an index. The singular-frame guard runs only when inserting before a lane. localizeInScene keeps the composed world poses on decompose failure, then addLane inserts them as local poses. The layout likewise skips the singular pool, so the appended lane can be offset and the pool stays at its old size.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/laneBoundaryLayer.ts
- size: function
- cause: singular frame checked only for indexed insertion
- confidence: sure

## Adding the first lane grows an empty pool that can already fit a lane
- where: packages/diagram/src/containers/containerStencils.ts:178 (addLane)
- scenario: Build an empty row pool with lanes: [] and a height of 80, then add a lane. Its fixed initial height of 120 makes the arrival layout grow the pool from 80 to 120. The documented first-lane behavior is to fill the existing pool, which has more than the 40-unit minimum.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: fixed size also used for the first lane
- confidence: sure

## A later root can steal an insertion from a container painted above it
- where: packages/diagram/src/containers/canDropInto.ts:108 (diagramDropParentAt)
- scenario: Draw two overlapping containers on distinct layers, with the upper-layer container earlier in roots. Draw a shape centered in both bodies using the stencil tool. The traversal overwrites the earlier candidate with the later lower-layer container, although core paints the upper-layer container on top.
- evidence: read
- severity: medium
- fix: packages/diagram/src/stencilTool.ts, packages/diagram/src/itemDropTarget.ts
- size: function
- cause: tree preorder used as paint order
- confidence: sure

## A lane resize can call a custom commit after the lane is locked
- where: packages/diagram/src/containers/containerActions.ts:193 (createLaneResizeAction)
- scenario: Start dragging a lane boundary with DiagramView's onEditContainer installed, then lock the lane or a later lane before releasing the pointer. The initial eligibility check has already passed. The preview continues and onEnd calls the custom commit, which emits the edit without checking lock state. The default commit alone rechecks locks.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gesture eligibility captured only at press
- confidence: sure

## A compose-only drop-parent adapter throws when a region contains the insertion
- where: packages/diagram/src/containers/canDropInto.ts:108 (diagramDropParentAt)
- scenario: Pass a DropParentScene adapter for an upright region with a composition object containing only compose, as the declared interface permits. An insertion into the body reaches childVerdict, which treats that composition as frame-composing and calls its missing decompose method through frameInverts.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: narrower composition contract cast to full scene contract
- confidence: sure

## A lane boundary can capture input in a view that does not paint the lane
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:170 (createLaneAffordance)
- scenario: A scene keeps a pool on one layer and a lane on a higher layer. A view paints the pool's layer but excludes the lane's layer. The boundary is still offered as an exclusive hit because the layer gate checks the pool, while laneResizable checks scene visibility rather than the view's layer filter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pool layer substituted for lane layer
- confidence: sure

## Sliding along a skewed lane boundary resizes the lane
- where: packages/diagram/src/containers/containerActions.ts:182 (createLaneResizeAction)
- scenario: A row pool has affine transform [1, 0, 1, 1], so its lane boundary is horizontal while the stack axis draws diagonally. Drag 20 world units horizontally along the boundary. The dot product adds 10 units of lane height, even though the pointer did not move across the boundary.
- evidence: read
- severity: low
- fix:
- size: function
- cause: orthogonal projection used for skewed axes
- confidence: sure

## A rotated lane boundary shows the resize cursor for its original axis
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:171 (createLaneAffordance)
- scenario: Rotate a row pool by 90 degrees. Its boundary becomes vertical and dragging it resizes horizontally, but hovering still shows row-resize, indicating vertical motion.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cursor derived from layout axis instead of drawn axis
- confidence: sure

## A pool header that shares the stack axis is covered by the first lane
- where: packages/diagram/src/containers/laneStack.ts:54 (stackedLanes)
- scenario: Use a column layout with a left header, as in the editedColumns fixture in canDropInto.test.ts. The body and drop region begin 32 units from the left edge, but the first lane still starts at the pool's left edge. The layout places lanes over the header and counts the header's space toward lane widths when fitting the stack.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerStencils.ts
- size: function
- cause: stack origin and extent read from outer bounds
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
