## Stencil insertion can choose a container whose body is clipped away
- where: packages/diagram/src/containers/canDropInto.ts:92 (diagramDropParentAt)
- scenario: Put a diagram container inside a group with `clip: 'outline'` and scroll the group until part of the inner body is outside the clip. Click that invisible part with a shape stencil. The body test and child verdict both pass, so the new shape becomes a child of the invisible container and is clipped immediately. The hit should fall through to a visible eligible region or the top level.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missing ancestor clip test
- confidence: sure

## Clipped lane boundaries still intercept pointer gestures
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:199 (createLaneAffordance)
- scenario: Place a pool in a group with `clip: 'outline'` and scroll the group until a lane boundary is outside the clip. The layer still publishes an exclusive outline hit for the entire boundary, so a drag in the clipped-away area resizes an invisible lane. The hit region should be confined to the visible boundary.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: affordances ignore ancestor clips
- confidence: sure

## Resizing a lane in a turned translation-only pool previews the wrong stack
- where: packages/diagram/src/containers/containerActions.ts:95 (laneResizeFrame)
- scenario: Use `RECT_POSE_COMPOSITION` with a row pool and rotate the pool 90 degrees. That composition adds translation only, so the layout still stacks lanes vertically and the lane boundary drag measures vertical motion. The resize frame treats the pool rotation as a child-frame rotation and shifts later lanes horizontally for a vertical drag. The layout then restacks them on commit, producing a jump from the preview.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerStencils.ts
- size: function
- cause: hard-coded rigid frame for a translation-only layout
- confidence: sure

## Releasing a container moves the contents of a derived group
- where: packages/diagram/src/containers/containerStencils.ts:281 (releasePlan)
- scenario: In a default rigid scene, put a group using `dependsOn: 'children'` and `derivePose: unionOfChildren` inside a container at x=200. Put a shape at stored x=50 under the group. The group is an envelope, so the shape is stored in the outer container's frame and draws at x=250. Release the outer container to the root. The plan rebases only the group, whose drawn pose is derived anyway. Its shape now draws at x=50. The shape should stay at x=250.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: reparenting rebases immediate members but skips descendants stored through envelopes
- confidence: sure

## Releasing a lane leaves the remaining lanes in their old theme slots
- where: packages/diagram/src/containers/containerStencils.ts:308 (releaseMembers)
- scenario: In a themed pool with three rows and distinct alternating lane strokes, release the first row. The departing lane is removed and the others restack, but their stored strokes and title colors keep their former theme slots. The same pool built with those two rows, or recolored through the theme writer, assigns the first theme slot to the new first row. Add lane already reapplies slot styles to lanes whose indices change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: departure does not update position-dependent styles
- confidence: sure

## Container stencil titles ignore the configured typeface
- where: packages/diagram/src/containers/containerStencils.ts:94 (containerBuild)
- scenario: Set a diagram stencil editor's font family to a registered custom face and insert a container or pool from its palette. Shape stencil text receives the configured font and data-built region titles can receive that family through `regionSpecs`, but the container builder passes no family for either the region or its initial lanes, so each title is created in the default face.
- evidence: read
- severity: low
- fix: packages/diagram/src/containers/regionSpecs.ts, packages/diagram/src/stencilTool.ts
- size: design
- cause: container build options drop the title typeface
- confidence: sure

## Duplicating a region breaks its title association
- where: packages/diagram/src/containers/trait.ts:93 (titleIdOf)
- scenario: Duplicate a titled container with the standard Duplicate action. Its subtree is copied, and `copySubtree` assigns fresh IDs to both the container and the title. The new title is no longer named `<new container id>/title`. Resizing the duplicate leaves the title at its old width, and Release members moves the title into the parent as ordinary content instead of removing it with the box.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/regionSpecs.ts, packages/diagram/src/containers/containerLayout.ts, packages/diagram/src/containers/laneStack.ts, packages/diagram/src/containers/containerStencils.ts, packages/diagram/src/containers/containerActions.ts, packages/diagram/src/containers/containerTitle.ts
- size: design
- cause: title ownership is encoded in node IDs that subtree copy remints independently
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
<!-- done: 7 findings, files read: 12 -->
