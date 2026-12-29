## Stencil insertion can target a region hidden by an ancestor's clip
- where: packages/diagram/src/containers/canDropInto.ts:86 (diagramDropParentAt)
- scenario: Put a diagram container inside a clipping scene group and scroll its content until part of the container body is beyond the clip. Draw a stencil centered on that clipped portion. The region's body and child verdict still pass, so the stencil is inserted into the clipped subtree and can disappear. The target search should skip that region at the point, as the move layout's clip hit test does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing ancestor clip hit test
- confidence: sure

## Adding a lane can be offered past a locked lane that the layout will rotate
- where: packages/diagram/src/containers/containerStencils.ts:155 (restackLocked)
- scenario: Load a saved row pool whose first lane has a nonzero rotation but the stacked x, y, width and height, then lock that lane and add at the end. The preflight accepts the first lane as unchanged and the add button is offered. The pool's arrival writes an upright first lane, and the scene rejects the batch with SceneArrivalRefused. The preflight should refuse the write and addLane should return null.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: lock preflight compares dimensions and position only
- confidence: sure

## Scrolling a region moves its title away from the editable header
- where: packages/diagram/src/containers/regionSpecs.ts:87 (regionSpecs)
- scenario: Scroll a titled top-header container vertically using scene.scroll.set, as the container tests do for scrolled content. The title is a regular child, so its drawn position moves with the content. The regionHeaderAt hit strip remains on the stationary region box. The title should remain in the header that a double-click edits.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerTitle.ts, packages/diagram/src/containers/containerLayout.ts, packages/diagram/src/containers/laneStack.ts, packages/diagram/src/containers/containerActions.ts
- size: design
- cause: header title uses the scrolling content frame
- confidence: sure

## Releasing members can be enabled even when the destination layout refuses the edit
- where: packages/diagram/src/containers/containerStencils.ts:275 (releasePlan)
- scenario: Put a container with two members in a diagram container whose custom layout admits just one child through its arrive hook. With the default diagram drop verdict, canReleaseMembers accepts both members as ordinary shapes. Running the enabled command replaces the inner container with two children, the outer layout refuses, and the scene throws SceneArrivalRefused while rolling back. The release eligibility should reflect the layout's refusal.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerActions.ts
- size: design
- cause: release eligibility checks the drop verdict without the destination layout
- confidence: sure

## Resizing a turned pool can slide later lane members out of place
- where: packages/diagram/src/containers/containerActions.ts:134 (laneResizeFrame)
- scenario: Build a two-row pool in a scene using IDENTITY_POSE_COMPOSITION, turn the pool 90 degrees, and put a shape in the second lane. Drag the first lane's boundary 30 units. The second lane is positioned relative to the resized pool's new upright box, whose origin moved to keep the turned pool's edge fixed. The shape is shifted by 30 units along y alone. Its offset from the second lane changes in preview and on commit. The shape should follow the lane's actual displacement.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: descendant translation omits the pool origin adjustment
- confidence: sure

## Add-lane callbacks lose the pointer location in client coordinates
- where: packages/diagram/src/containers/containerActions.ts:243 (createAddLaneAction)
- scenario: Supply a commitAddLane callback that opens a DOM editor by the clicked add button using ctx.screen. A real pointer click has clientX and clientY in the immediate action params, but the callback is handed a context with only its world point, modifiers, and deps. The editor falls back to a different location. The callback should receive the click's client coordinates when supplied.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete immediate invocation context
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
