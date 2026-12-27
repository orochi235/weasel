## Move startup leaves the run open when a transform follower throws
- where: packages/editing/src/actions/move/action.ts:59 (moveAction.start)
- scenario: A move binding starts its behaviors and snap session, then a registered transform follower throws from its begin callback. Preview construction throws after the action acquires the override hold, before it returns the handle that owns cleanup. The hold and snap session are left open and the started behaviors never receive cancellation or settlement.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/endRun.ts
- size: function
- cause: fallible initialization outside the teardown boundary
- confidence: sure

## A failed release can bypass behavior cancellation before any behavior hears it
- where: packages/editing/src/actions/move/action.ts:106 (moveAction.onEnd)
- scenario: A behavior arms a dwell timer during a move. At release, constructing MoveEnd.moved consults a custom pose descriptor for another pose and throws. endBehaviors has already invoked told, but has not entered reduceBehaviorEnd, so neither onEnd nor onCancel clears the timer. The notification flag should change only once the release is ready to dispatch.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/index.ts
- size: line
- cause: premature end notification flag
- confidence: sure

## A vanished snap container still suppresses snap-back or deletion
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:167 (released)
- scenario: Wire the demo's snapToContainer followed by snapBackOrDelete. After a bin captures the drag, remove the bin and release at the last sampled point. released rejects the missing bin but leaves ctx.snap populated, so snapBackOrDelete also defers and the token commits a plain translation to the obsolete slot. It should follow the free-release policy.
- evidence: read
- severity: medium
- size: function
- cause: withdrawn target remains in gesture context
- confidence: sure

## Two active container snaps preview the later slot and commit the earlier one
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:167 (released)
- scenario: Put two instant snapToContainer behaviors on the same binding with overlapping target regions and different slots. The behavior fold paints the second slot and announces the second target, but released ignores that announcement and the first behavior claims the commit with its own slot. The preview and release should agree on the target.
- evidence: read
- severity: medium
- size: design
- cause: competing snap ownership between frame fold and release
- confidence: sure

## A removed dragged node makes a container snap throw at release
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:201 (plantOps)
- scenario: Drag two nodes onto an instant container snap with slots for both, then remove one dragged node through a document update before releasing. The captured dragged ids still include it and plantOps asks the commit adapter for its pose. The adapter throws SceneMembershipError and the surviving node's drop fails. The ordinary landing planner skips removed dragged nodes.
- evidence: read
- severity: medium
- size: function
- cause: slot commit trusts captured membership
- confidence: sure

## A snapped drop can land inside a container hidden during the drag
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:167 (released)
- scenario: Dwell over a visible bin and hide the bin before letting go at the same point. The action reuses the last frame and released validates only existence and ancestry, so it can move the token under a hidden group. The shared childVerdict rejects a hidden parent for other drops.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/session.ts, packages/editing/src/actions/move/capture.ts, packages/editing/src/actions/clone/behaviors.ts
- size: design
- cause: snap commit bypasses current destination eligibility
- confidence: sure

## A container snap moves unslotted nodes to the wrong visible position across parallax layers
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:252 (keptInPlace)
- scenario: Snap two marks from a foreground layer into a bin on a parallax layer. Give the first a slot and leave the second to ride along. The second mark previews in its foreground plane. The commit changes its layer and converts its foreground pose directly into the bin's parent frame, so the change of plane adds a visible jump. The ordinary reparent landing converts between the layer planes before rebasing the pose.
- evidence: read
- severity: medium
- size: function
- cause: missing source-to-destination plane conversion
- confidence: sure

## A cloned copy cannot snap inside its original
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:104 (track)
- scenario: Alt-drag a group and have findTarget offer a slot inside the original group. The copy would get fresh ids and could safely be inserted there, yet track rejects the original as part of the dragged selection and released repeats that check. With snapBackOrDelete also installed, the clone is canceled.
- evidence: read
- severity: low
- size: function
- cause: move cycle check applied to fresh clone ids
- confidence: sure

## Clamping after a container snap leaves its explicit slot outside the bounds
- where: packages/editing/src/actions/move/behaviors/clampMove.ts:76 (clampMove)
- scenario: Place clampMove after snapToContainer as the clamp documentation directs for translation-shaping behaviors. Drag a mark toward a snap slot outside the bounds. The clamp corrects the group delta, but the frame keeps the snap's explicit pose and the snap release writes that slot. The mark previews and commits beyond the limit.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/frame.ts, packages/editing/src/actions/move/behaviors/snapToContainer.ts
- size: design
- cause: delta constraint cannot constrain explicit landing poses
- confidence: sure

## Layout exits can refuse a drop without previewing the refusal
- where: packages/editing/src/actions/move/behaviors/layoutDrop.ts:60 (layoutDrop.onMove)
- scenario: Drag a child out of a layout group with reparentOnDrop off and hold it over a plain group whose canDropInto returns a reason. The layout preview only checks layout targets, and reparentOnDrop skips its preview. At release resolveLayoutExits checks the plain group and sends the child home. The refusal should be shown during the drag, as it is for a refused layout target.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/commit/layoutRelease.ts
- size: design
- cause: source-layout exit decisions run only at release
- confidence: sure

## A layout refusal survives a capacity change before release
- where: packages/editing/src/actions/move/behaviors/layoutDrop.ts:72 (layoutDrop.onEnd)
- scenario: Hold a drag over a layout group that refuses with a capacity reason. Another document edit frees a slot, then the user releases at the same point. A previously accepted layout target gets checked again against the live scene, but the cached refusal aborts immediately even though the group now accepts the drop.
- evidence: read
- severity: low
- size: function
- cause: asymmetric revalidation of cached drop verdicts
- confidence: sure

## Alt-drag shows one shared translation but commits separate snap slots
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:146 (snapToContainer clone onMove)
- scenario: Alt-drag two marks onto a bin that returns a separate slot for each, with the slots spaced farther apart than the originals. The clone frame consumes only the primary slot's translation, so the second ghost stays at its original offset. Release passes both slots to copyOps and the second copy jumps to its assigned slot.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clone/behaviors.ts, packages/editing/src/actions/clone/action.ts
- size: design
- cause: clone frame drops per-node snap poses
- confidence: sure

## Snapping an envelope into a turned slot only translates its previewed members
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:90 (snapped)
- scenario: In the turned-container case covered by move.layoutDropEnvelopeTurned.test.ts, snap a derived envelope with two horizontal marks into a quarter-turned slot. snapped produces an explicit pose only for the envelope. The move frame carries its members by translation, so they stay horizontal in the preview, while landedDescendantOps rotates their arrangement on release.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/frame.ts, packages/editing/src/actions/move/landedDescendants.ts
- size: design
- cause: descendant preview drops the slot's frame change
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

<!-- done: 13 findings, files read: 8 -->
