## Clamp leaves an explicit snap slot outside its bounds
- where: packages/editing/src/actions/move/behaviors/clampMove.ts:71 (clampMove)
- scenario: Put clampMove last, as documented, after an instant snapToContainer whose slot is beyond the clamp rectangle. The clamp corrects the group delta, but nextFrame still previews the explicit slot pose and snapToContainer commits that slot. The node should stay within the clamp in both paths.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/frame.ts, packages/editing/src/actions/move/behaviors/snapToContainer.ts
- size: design
- cause: clamp adjusts only the translation channel
- confidence: sure

## Snap-back can delete a node that was shown inside the radius
- where: packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts:71 (snapBackOrDelete)
- scenario: Use a move behavior that pins a root through its documented poses result, followed by snapBackOrDelete with radius 10 and the delete policy. Drag 30 units and release while the preview still shows the root at its start. endBehaviors fills current from the raw translation, so the root is deleted even though its shown displacement was zero.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/index.ts
- size: design
- cause: radius test uses translated pose instead of shown pose
- confidence: sure

## Removing a snap container can turn a snap-only drag into a free move or clone
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:171 (released)
- scenario: Pair snapToContainer with snapBackOrDelete as documented. Capture a slot, remove the destination through a scene edit while holding the pointer still, then release at the same point. released rejects the missing parent but leaves its snap announced in ctx.snap. Both variants of snapBackOrDelete then defer, so the default action can move or copy the selection at the cached snap delta. The release policy should see that there is no valid snap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release invalidates private snap state without withdrawing the published snap
- confidence: sure

## A removed dragged node can abort a snapped drop for the remaining selection
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:201 (plantOps)
- scenario: Snap two selected marks that each have a slot, remove one through another scene edit during the drag, and release without moving. slotsFor still includes the removed mark, and building its setPose op calls the document adapter's getPose for the missing id, which throws. The default move and landing plan skip removed ids and continue with surviving roots.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot planning uses captured ids without checking live membership
- confidence: sure

## A slotless member jumps when a snap reparents it to another layer
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:252 (keptInPlace)
- scenario: Select two marks on the base layer, snap the first into a container on a parallax layer, and give the second no slot. Pan so the destination layer has a nonzero offset. The second is previewed at its translated base-layer position, but the commit changes its layer and interprets that same world pose in the destination plane. It jumps by the layer offset instead of preserving the previewed position.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pose is rebased into the destination parent without crossing layer planes
- confidence: sure

## A layout refusal is cached through release after the destination starts accepting
- where: packages/editing/src/actions/move/behaviors/layoutDrop.ts:72 (layoutDrop.onEnd)
- scenario: Hover a layout container whose canDropInto currently returns a refusal reason, change the container's acceptance while keeping the pointer stationary, then release. The move action does not resample an unchanged release and layoutDrop immediately returns null from the cached refusal. An accepted layout target is checked against the live scene at release, and ordinary reparent and page drops also consult the current verdict.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release revalidates only the accepted branch of the drop pass
- confidence: sure

## Failed follower initialization leaves started move behaviors without teardown
- where: packages/editing/src/actions/move/action.ts:59 (moveAction.invoker.start)
- scenario: A binding behavior allocates a subscription in onStart and unregisters it in onCancel. If a transform follower then throws from begin, createTransformPreview throws before the action returns its handle. The dispatcher has no handle to cancel, and the action never notifies the started behavior or settles any nodes caught mid-glide during beginMove.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: no cleanup around preview initialization after gesture startup
- confidence: sure

## Alt-drag previews multiple snapped copies at the first copy's offset
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:146 (snapToContainer.clone.onMove)
- scenario: Alt-drag two marks 20 units apart into a container whose findTarget places their copies in slots 60 units apart. track calculates both slot poses, but CloneBehaviorResult carries only transform and snap, so the clone frame keeps the original 20-unit spacing. On release copyOps receives both poses and creates the copies 60 units apart.
- evidence: read
- severity: medium
- fix: packages/core/src/interactions/gestures/types.ts, packages/editing/src/actions/clone/behaviors.ts, packages/editing/src/actions/clone/action.ts
- size: design
- cause: per-root slot poses are dropped by the clone preview contract
- confidence: sure

## Release can put the first snapped node in an out-of-date slot
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:77 (slotsFor)
- scenario: Capture a slot returned by findTarget from a container's live contents. While the pointer stays still, insert an item that moves that slot without removing the container, then release at the same point. The primary node commits the slot pose cached on the last move, while the remaining nodes query findTarget again and get the updated slots. All nodes should use the same current slot assignment.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release mixes the cached primary slot with freshly resolved secondary slots
- confidence: sure

## Files read

packages/editing/src/actions/move/action.ts
packages/editing/src/actions/move/behaviors/clampMove.ts
packages/editing/src/actions/move/behaviors/index.ts
packages/editing/src/actions/move/behaviors/layoutDrop.ts
packages/editing/src/actions/move/behaviors/pageDrop.ts
packages/editing/src/actions/move/behaviors/reparentOnDrop.ts
packages/editing/src/actions/move/behaviors/snapBackOrDelete.ts
packages/editing/src/actions/move/behaviors/snapToContainer.ts

<!-- done: 9 findings, files read: 8 -->
