## Stencil insertion can target a container that is clipped out
- where: packages/diagram/src/containers/canDropInto.ts:86 (diagramDropParentAt)
- scenario: Place a diagram container under a group with `clip: 'outline'`, with the container's body extending beyond the group's outline. Draw a stencil in the clipped-off part. The search uses render order, visibility flags, and the container's box, so it chooses the hidden part of that container and inserts the stencil where the group's clip also hides it. The clipped body should not be an insertion target at that point.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: insertion hit test ignores ancestor clips
- confidence: sure

## Adding a lane succeeds without growing a pool that has no layout
- where: packages/diagram/src/containers/containerStencils.ts:214 (addLane)
- scenario: Draw a two-lane pool and remove its layout with the supported `scene.setLayout(poolId, null)` call. The add button is still offered. Appending a 120-unit lane creates it centered on the old end boundary, overlapping the last lane by 60 units, and leaves the pool at its old size. The documented add operation should grow and restack the pool or decline the edit when no stack layout can perform it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: growth delegated to a layout that admission never checks
- confidence: sure

## A turned pool's lane edits use a rotating frame in a translation-only scene
- where: packages/diagram/src/containers/containerActions.ts:94 (laneResizeFrame)
- scenario: Build a row pool in a scene using core's `RECT_POSE_COMPOSITION` and rotate the pool a quarter turn. The existing lane boxes stay upright because translation-only composition does not turn children. Drag the boundary of the first lane. The frame shifts later lanes along the pool's rotated Y axis, so the preview moves them sideways while the resting layout stacks them vertically. The companion add path also rotates the new lane's proposed pose before the layout orders it, which can put an append at the wrong position in the stack.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/containerStencils.ts
- size: design
- cause: treating every composing scene as rigid composition
- confidence: sure

## A captured add button still edits a pool that became hidden
- where: packages/diagram/src/containers/containerActions.ts:242 (createAddLaneAction)
- scenario: Press the add-lane button, hide its pool before pointer-up through `scene.setHidden` or a layer visibility toggle, and release without moving. The click recognizer carries the pointer-down affordance. The draw path hides the button, but the action rechecks only `canAddLane`, which still admits the now-hidden pool, so it adds a lane or calls the custom commit from a control no longer available.
- evidence: read
- severity: low
- fix:
- size: line
- cause: click revalidation omits the affordance visibility rule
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

<!-- done: 4 findings, files read: 12 -->
