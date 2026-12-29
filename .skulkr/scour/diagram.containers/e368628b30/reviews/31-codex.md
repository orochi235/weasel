## Stencil insertion can choose a container clipped off the page
- where: packages/diagram/src/containers/canDropInto.ts:86 (diagramDropParentAt)
- scenario: Put a container across a page edge and draw a stencil just outside the page, in the clipped part of its body. The render-order scan and body test still choose that container, so the stencil becomes a child of the page and is clipped. The clipped body should be ineligible. Core pages install an ancestor clip through pageNodes.ts.
- evidence: read
- severity: medium
- fix: packages/diagram/src/stencilTool.ts, packages/core/src/canvas/contentLevels.ts
- size: function
- cause: insertion targeting skips ancestor clips
- confidence: sure

## Lane chrome remains interactive outside its ancestor clip
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:197 (createLaneAffordance)
- scenario: Put a row pool on a page with its last lane extending past the page bottom. The page clips the lane, but the canvas chrome still emits the exclusive drag region for its full far edge and the plus button for the off-page pool end. A drag on that blank area can resize the clipped lane.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/contentLevels.ts
- size: function
- cause: lane affordances ignore ancestor clips
- confidence: sure

## A title edit claims a double-click even when the title lookup declines
- where: packages/diagram/src/containers/containerTitle.ts:59 (createEditContainerTitleAction)
- scenario: A caller binds the exported action with a gate point in the header and a resolved press point in the body, or a hit becomes unavailable between the dispatcher's gate and invocation. The second lookup returns null and the action returns undefined. The immediate dispatcher treats that as handled, preventing the next eligible double-click binding from running.
- evidence: read
- severity: low
- fix:
- size: line
- cause: missing immediate-action pass result
- confidence: sure

## Adding a lane reports success for a pool whose stack never runs
- where: packages/diagram/src/containers/containerStencils.ts:214 (addLane)
- scenario: Build a scene with a mark carrying the public pool trait and no layout, add an existing lane, then call addLane at the end. canAddLane accepts the pool. addLane inserts a lane centered on the bottom edge, but never grows the pool or moves the new lane below the existing one. Those writes are delegated to a layout the pool lacks. The same pool is offered an Add lane button.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/laneBoundaryLayer.ts
- size: function
- cause: eligibility accepts pools without the required stacking layout
- confidence: sure

## A lane resize reapplies the press-time size after a concurrent resize
- where: packages/diagram/src/containers/containerActions.ts:182 (createLaneResizeAction)
- scenario: Start dragging a 120-unit lane. During the drag another editor resizes it to 180 on the shared scene. Move the pointer 20 units and release. The action revalidates the current lane but requests 140 using its press-time dimensions, shrinking the newly grown lane. When the lane's size changes externally, the drag should rebase or cancel.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview and commit use a stale resize baseline
- confidence: sure

## Pool titles use different fonts when drawn and when rebuilt from the same theme
- where: packages/diagram/src/containers/containerStencils.ts:94 (containerBuild)
- scenario: Set a diagram theme with a custom font family, then draw a pool with the stencil tool. The pool and its initial lane titles use regionSpecs' default family. The same pool built through diagramScene uses the theme family. Adding a lane with an explicit color style in the themed scene also leaves its title in the default family because addLane excludes the new id from themeWrites.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/regionSpecs.ts, packages/diagram/src/stencilTool.ts
- size: function
- cause: interactive builders omit the title font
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
