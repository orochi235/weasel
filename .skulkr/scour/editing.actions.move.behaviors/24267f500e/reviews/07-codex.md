## A failing transform follower start leaves an open move run
- where: packages/editing/src/actions/move/action.ts:58 (moveAction)
- scenario: A binding starts a behavior with a cleanup callback, and a registered transform follower throws from its public `begin` callback. `createTransformPreview` invokes that callback after `beginMove` and after acquiring the pose hold. Startup exits before returning the handle, so no move end runs to drop the hold, cancel and settle the behavior, or release a node grabbed mid-glide. Resize and rotate explicitly unwind this startup failure.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unguarded preview setup after behavior startup
- confidence: sure

## ClampMove leaves explicit snap poses outside its bounds
- where: packages/editing/src/actions/move/behaviors/clampMove.ts:76 (clampMove)
- scenario: Bind an instant `snapToContainer` with a slot outside the bounds, followed by `clampMove` as documented. The snap returns both a translation and an explicit pose. Clamp corrects only the translation. The frame fold keeps the explicit pose, and the snap end handler commits the slot, so the preview and release both escape the bounds.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/frame.ts, packages/editing/src/actions/move/behaviors/snapToContainer.ts
- size: design
- cause: the constraint applies only to the shared delta
- confidence: sure

## A cleared layout refusal still aborts a stationary release
- where: packages/editing/src/actions/move/behaviors/layoutDrop.ts:72 (layoutDrop.onEnd)
- scenario: Hover over a layout that refuses a drop with a reason. While the pointer stays still, update the canDropInto rule to accept the selection, then release at the same point with the same modifiers. The cached refusal aborts the drop, although the accepted-pass branch rechecks the live scene and page and reparent behaviors also resolve their releases live.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: only accepted layout passes are revalidated at release
- confidence: sure

## A vanished snap target bypasses snap-back and can leave a free clone
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:171 (released)
- scenario: Use the combination in MoveSnapDemo, wait for a token to snap, then remove the bin through a scene edit before a stationary release. The bin is gone but its announcement stays in ctx.snap. The next snapBackOrDelete sees a snap and defers, so the token translates by the stale snap delta instead of returning home, or an Alt-drag creates a copy with no valid snap target.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: withdrawing the release target leaves the shared snap published
- confidence: sure

## A superseded snap can still supply the committed drop
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:171 (released)
- scenario: Bind two instant snappers whose hit areas overlap, one for bin A and one for bin B. Both keep a committed target. The frame fold shows the later behavior's slot in B, but on release the earlier behavior returns ops for A because it never checks which snap the frame published. First-answer ordering then commits A.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: private target validation ignores the frame's winning snap
- confidence: sure

## A losing snap still runs placement callbacks and can abort the winning drop
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:148 (snapToContainer.clone.onEnd), packages/editing/src/actions/move/behaviors/snapToContainer.ts:158 (snapToContainer.onEnd)
- scenario: An earlier binding behavior claims or aborts the release. With two dragged roots and a live snap, the losing snap still calls the host's findTarget again for the other root, and builds ops or calls copyOps. If that callback throws during release, reduceBehaviorEnd discards the earlier decision and throws. An answered behavior is meant to perform cleanup only.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: end handlers ignore answered after clearing the timer
- confidence: sure

## Slotless snapped roots jump when dropped onto a different parallax plane
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:252 (keptInPlace)
- scenario: Drag two marks on the main plane to a bin on a half-scale plane. Give the first mark a slot and have the second ride at its previewed offset. landingOps changes the second mark's layer, while keptInPlace rebases its source-plane world pose directly into the destination parent. For a source-plane x of 80 and zero plane offset, it feeds the destination x of 80 instead of 40, so the mark appears at x 160 after release. The same conversion is missing for the envelope children that this helper rebases.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: change of layer without a source-to-destination plane conversion
- confidence: sure

## A removed dragged root makes a snapped multi-selection throw on release
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:201 (plantOps)
- scenario: Snap two selected marks to a live bin that supplies slots for both. Remove the first mark through a scene edit and release. The behavior still enumerates the captured dragged ids, adds the removed mark's slot, and calls the scene adapter's getPose for it. requireDocumentPose throws, losing the surviving mark's drop. The default translate and landing-plan paths skip removed roots.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: slot planning uses captured ids without checking live membership
- confidence: sure

## A clone preview ignores the separate slots that its release commits
- where: packages/editing/src/actions/move/behaviors/snapToContainer.ts:146 (snapToContainer.clone.onMove)
- scenario: Alt-drag two marks starting at x 0 and 20. Let findTarget give them slots at x 100 and 180 in the same bin. The clone behavior returns the ordinary move result with per-id poses, but the clone frame consumes only its translation and snap, so the second ghost shows at x 120. Release uses both slots and places the second copy at x 180. The regular move displays both slots.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/clone/behaviors.ts, packages/editing/src/actions/clone/action.ts, packages/core/src/interactions/gestures/types.ts
- size: design
- cause: clone slot placement is passed only to the commit path
- confidence: sure

## A failing reflow settlement leaves other layout glides running
- where: packages/editing/src/actions/move/behaviors/layoutDrop.ts:101 (layoutDrop.onSettled)
- scenario: A layout opens room by gliding two siblings. On cancel, the supplied ReflowTransition.settle throws for the first sibling, for example when its pose interpolation fails. The second sibling is never settled and the released dragged ids are never handed to landReleased. A non-settling built-in glide can keep its preview override after it reaches its slot.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/layout/glide.ts
- size: function
- cause: the per-id cleanup loop stops at its first error
- confidence: sure

## Refused page exits can show no refusal during the drag
- where: packages/editing/src/actions/move/behaviors/pageDrop.ts:31 (pageDrop.onMove)
- scenario: Use the paged layout-exit case in move.layoutExitRefusal.test.ts. Drag a child out of a nested layout on page A toward page B, which rejects it with a reason, with reparentOnDrop off. The preview's planLandings sees a nested child and no reparent request, so it shows no refusal. At release the earlier layout behavior resolves the exit to page B, sees the rejection, and sends the child home.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/behaviors/layoutDrop.ts, packages/editing/src/actions/move/commit/layoutRelease.ts
- size: design
- cause: refusal preview omits the source layout's exit decisions
- confidence: sure

## Children of a dragged group jump backward when reflow settles the release
- where: packages/editing/src/actions/move/behaviors/layoutDrop.ts:39 (noteReleased)
- scenario: With reflow transitions and composing group frames enabled, translate a group from x 0 to x 100 with a child at local x 10. The child is shown at x 110, but releasedPoses composes its local preview through the document-only frame at x 0 and records world x 10. After the group commits at x 100, landReleased rebases that world pose to local x -90 and starts the child's glide there, making it jump backward before returning to x 110.
- evidence: read
- severity: medium
- fix: packages/editing/src/actions/move/layout/glide.ts
- size: function
- cause: release capture mixes preview poses with document parent frames
- confidence: sure

## Replacing the reflow transition mid-drag leaves previews in the old transition
- where: packages/editing/src/actions/move/behaviors/layoutDrop.ts:96 (layoutDrop.onSettled)
- scenario: Pass a live external ReflowTransition to SceneCanvas, drag into a layout so a sibling starts gliding, then remove or replace the reflowTransition prop before ending the drag. The layout dep getter now returns null or another transition. The end handler settles only through that latest value and clears its ids, so the old transition can retain the sibling's override. The old owner should settle the glides it started.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: gliding ids are stored without their owning transition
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
