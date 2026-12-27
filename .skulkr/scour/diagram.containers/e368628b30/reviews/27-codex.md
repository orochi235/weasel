## Releasing a container falsely exceeds its parent's capacity
- where: packages/diagram/src/containers/containerStencils.ts:222 (landsIn)
- scenario: A full outer container has a nested container with one member. A capacity hook counts incoming children and subtracts the supplied leaving children. Releasing the inner container would replace it with its sole member, but the release asks the hook about the incoming member alone, so the hook rejects it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release omits the outgoing container from the drop verdict
- confidence: sure

## A composition accepted by DropParentScene can throw during hit testing
- where: packages/diagram/src/containers/canDropInto.ts:108 (diagramDropParentAt)
- scenario: A scene adapter implements the declared composition with just a compose method and exposes an unlocked container. A point in the body reaches childVerdict, where the absent closure is treated as a composing strategy and frameInverts calls the missing decompose method. The adapter should be able to pick the container without throwing.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: cast from compose-only interface to full composition
- confidence: sure

## Stencil insertion picks containers at their unscrolled positions
- where: packages/diagram/src/containers/canDropInto.ts:111 (diagramDropParentAt)
- scenario: An outer container scrolls its content so an inner container appears 100 units above its stored position. Drawing a stencil in the visible inner body can pick the outer container instead. Drawing at the inner body's old position can pick the inner container.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: world walk omits scrolled child frames
- confidence: sure

## Deleting a lane during a resize can throw on the next move
- where: packages/diagram/src/containers/containerActions.ts:189 (createLaneResizeAction)
- scenario: Begin resizing the first lane, delete a later lane through a scene edit, then move the pointer. The preview still walks the press-time lane list. When it resolves the deleted lane through the document pose adapter, requireDocumentPose throws SceneMembershipError. The gesture should drop or revalidate the stale preview.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: frozen membership paired with live pose reads
- confidence: sure

## A lane that becomes hidden mid-drag still accepts the resize
- where: packages/diagram/src/containers/containerActions.ts:197 (createLaneResizeAction)
- scenario: Start dragging a visible boundary, hide its lane through a scene edit, and release at a changed size. The action calls its commit and the default writer checks locks but still changes the hidden lane. Starting a resize in the same hidden state declines.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no visibility recheck at gesture end
- confidence: sure

## Resize drag counts motion along a sheared boundary as a size change
- where: packages/diagram/src/containers/containerActions.ts:182 (createLaneResizeAction)
- scenario: Apply a shear with x'=x+y and y'=y to a row pool, then drag horizontally along a lane's horizontal boundary. The world-space dot product against the tilted stack direction reports a nonzero row-size delta even though the pointer's local y stays fixed.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: projection onto a nonorthogonal transformed axis
- confidence: sure

## A view can claim a resize boundary for a lane it does not paint
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:173 (createLaneAffordance)
- scenario: A pool is on a layer the view paints and one lane is on a different layer the view filters out. The lane remains visible in scene state, so its boundary is added with exclusive pointer ownership and can steal the press on otherwise visible content.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: view layer gate applied to pool only
- confidence: sure

## Scrolling a pool can disable appending after a locked lane
- where: packages/diagram/src/containers/containerStencils.ts:134 (restackLocked)
- scenario: Lock the first lane of a regular row pool and scroll the pool's content down by 20 units. Appending a lane ordinarily keeps the first lane's stored pose. The lock preflight reads that lane at y=-20 through scenePoseFrame, compares it with its layout position at y=0, and refuses the append.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document layout compared with view-scrolled geometry
- confidence: sure

## Scrolling a pool can change where an inserted lane lands in the stack
- where: packages/diagram/src/containers/containerStencils.ts:174 (addLane)
- scenario: Scroll a two-row pool down by more than half the first row's height and request insertion before the second row. The second row's viewed start supplies the insertion boundary, then the new pose is localized against the unscrolled pool. Its stored midpoint can precede the first row's midpoint, causing the layout to insert it first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: viewed lane geometry mixed with document localization
- confidence: sure

## Appending a lane bypasses the singular-frame check used for insertion
- where: packages/diagram/src/containers/containerStencils.ts:171 (addLane)
- scenario: Flatten an existing row pool with transform [0, 0, 0, 1], as the singular-pool test does. Adding before the first lane returns null, but appending skips the inverse check and passes a flattened world pose to localizeInScene. Localization leaves that pose untouched when inversion fails, so the new lane and title are added with invalid local geometry and the singular layout cannot arrange them.
- evidence: read
- severity: medium
- fix: packages/diagram/src/containers/laneBoundaryLayer.ts
- size: function
- cause: invertibility checked only for an indexed insertion
- confidence: sure

## Double-clicking a scrolled lane header uses its unscrolled box
- where: packages/diagram/src/containers/containerTitle.ts:33 (regionHeaderAt)
- scenario: Scroll a pool's content along the stack. In a part of the lane's visible header that lies outside its unscrolled box, picking returns the visible lane but the subsequent header test rejects it. Its title editor fails to open there.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: document-frame lookup in a view hit test
- confidence: sure

## Lane boundary hit regions stay at their unscrolled positions
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:71 (poolLanesOf)
- scenario: Scroll a pool's content along the stack by 30 units. The rendered lane's far edge moves 30 units, while the exclusive resize strip remains at the document edge. Dragging the visible boundary misses the resize strip, and dragging in the lane body at the old edge can resize it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: document-frame lookup for view affordances
- confidence: sure

## Rotating a pool leaves its resize cursor pointing along the old axis
- where: packages/diagram/src/containers/laneBoundaryLayer.ts:171 (createLaneAffordance)
- scenario: Rotate a row pool 90 degrees. Its boundary becomes vertical, and the resize action follows horizontal pointer movement, but hovering the boundary still shows the cursor for vertical resize.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cursor chosen from the stored stack axis
- confidence: sure

## Plain container stencils accept pool options they silently ignore
- where: packages/diagram/src/containers/containerStencils.ts:40 (ContainerStencil)
- scenario: A palette author defines a role 'container' stencil with a lanes list, which the public type accepts. Drawing it creates no lanes and ignores the list. The stencil type should reserve lane configuration for pool stencils.
- evidence: read
- severity: low
- fix:
- size: design
- cause: role-independent pool fields
- confidence: sure

## Drop picking ignores a container's derived pose
- where: packages/diagram/src/containers/canDropInto.ts:99 (diagramDropParentAt)
- scenario: Give a diagram container group a child-union derivation, using the same unionOfChildren pattern as the envelope test, and seed its stored pose with an empty box. The rendered region follows its members, but drawing a stencil in its visible body misses it because the picker tests the empty stored box.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: stored pose read bypasses derivation
- confidence: sure

## Lane drop commits omit size-only corrections shown by reflow
- where: packages/diagram/src/containers/laneStack.ts:173 (laneStackLayout.commitDrop)
- scenario: Load a saved row pool whose first lane is still at the correct start but retains a narrower width from before the pool was widened. Drag the second lane to the gap after the first. Reflow emits the first lane's full body width, but commitDrop emits no pose op for it because its x and y are unchanged. The strategy's commit should include the width correction it previewed.
- evidence: read
- severity: low
- fix:
- size: line
- cause: pose equality compares only position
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
<!-- done: 16 findings, files read: 12 -->
