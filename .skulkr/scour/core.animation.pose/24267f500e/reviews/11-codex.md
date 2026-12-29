## Undo during a pose animation without axes is overwritten by its next frame
- where: packages/core/src/animation/poseHelpers.ts:161 (tweenPose)
- scenario: Use the nested lerp-only pose from `poseHelpers.untracked.test.ts`, start the tween with history enabled, and undo halfway through. Undo restores x=0, but the next untracked frame writes its interpolated x and the tween eventually writes x=100 with the history entry undone. The spring fallback at line 217 behaves the same way. Undo is documented to restore the start of an in-flight move.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: fallback frame writes ignore later document changes
- confidence: sure

## Action insertions skip the configured enter animation
- where: packages/core/src/animation/poseTransition.ts:81 (bindPoseTransition)
- scenario: Install a seat with `enter` and insert a mark through the editor's insert action, which commits an op. The added mark appears immediately because the default write predicate rejects ops before the enter callback is reached. A direct scene insertion uses the callback, and the seat documents enter for added nodes generally.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: ordinary pose-write filtering also gates entry
- confidence: sure

## A path edit can carry an old animation into a different command stream
- where: packages/core/src/animation/poseTarget.ts:236 (scenePoseTarget)
- scenario: Animate a polygon containing `M L L`, then use `scene.setPose` to give it `M Q` and start a tween to another `M Q` path before an animator frame. Both paths have six coordinate axes. The target is reused and rebinds its live axes to the new path. The new commit updates `mine` before the overwrite check can stop the older voices, whose line-vertex offsets now affect a quadratic control point and endpoint. The edited path should start with a fresh target.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: target reuse checks only axis count and absorbs a pending overwrite
- confidence: likely

## Reflow retains removed nodes' preview glides indefinitely
- where: packages/core/src/animation/reflow.ts:98 (createClaims)
- scenario: Keep a standalone `createReflowTransition` for a scene and repeatedly add a fresh node, glide it to a preview slot, let the glide finish, and remove the node. The scene clears the override, but completed preview glides never run `stop`, and the transition never sweeps removed IDs. Their entries, targets and poses accumulate until disposal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preview claim lifetime is disconnected from scene membership
- confidence: sure

## Clearing a preview override makes an unchanged glide request leave the node at home
- where: packages/core/src/animation/reflow.ts:215 (glide)
- scenario: Glide a node from its document pose to a preview slot, then call `scene.overrides.clear(id)` and request that slot again. The cached glide still matches the slot and is on course, so the request returns without installing its override. The node stays at the document pose even after the glide finishes. A request for the preview slot should show it there.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: glide deduplication ignores whether the override is installed
- confidence: sure

## Removing or replacing a pose-transition seat leaves its old overrides visible
- where: packages/core/src/animation/poseTransition.ts:107 (usePoseTransition)
- scenario: Start a long settling glide with a standalone transition passed to `SceneCanvas`, then set `poseTransition` to null or swap in a different standalone transition. Set the same node's pose again. The old transition still owns its override and can mask that write until the old glide finishes. Disabling the seat only unsubscribes and disposes ghosts, and replacing it keeps the same subscription while the old transition is left running.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: seat lifecycle does not release the settles it started
- confidence: sure

## A custom pose lerp loses interpolated fields outside the target axes
- where: packages/core/src/animation/poseHelpers.ts:139 (tweenPose)
- scenario: Tween a polygon to a translated copy with larger corner radii and pass `pathPoseDescriptor` as geometry. Its lerp computes intermediate corners, but the target discards them when it encodes each sample into coordinate axes. `liveAxes` reconstructs the displayed polygon from the already-committed destination, so the corners jump to their final values at the beginning while the polygon moves. The helper promises to follow the supplied lerp.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/poseTarget.ts, packages/core/src/animation/reflowGlide.ts, packages/animator/src/engine/tweenPath.ts
- size: design
- cause: target path projection discards pose fields outside its axes
- confidence: sure

## Canceling all animations can strand a reflow's frame subscription
- where: packages/core/src/animation/reflowGlide.ts:117 (createGlideFeed)
- scenario: Start a preview glide on a standalone reflow and call `animator.cancelAll()` before the next frame, then drop the transition. The animator halts its frame loop and sends cancellation events, but a base reflow has no event listener and closes its frame subscription only from a later tick or explicit disposal. A long-lived animator retains the otherwise abandoned transition and scene while idle.
- evidence: read
- severity: low
- fix: packages/core/src/animation/reflow.ts
- size: function
- cause: idle feed cleanup depends on another tick after cancellation
- confidence: sure

## A move refused by a second animator still writes the document and history
- where: packages/core/src/animation/poseHelpers.ts:145 (tweenPose)
- scenario: Start moving a scene node with one animator, then call `tweenPose` for the same node with a second animator, as two views of one scene can do. Both adapters resolve to the same scene target. Option validation passes and the helper records the second destination before the second animator checks ownership and throws. The rejected move has changed the document and added history. The spring path at line 197 has the same ordering.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: preflight validation omits animator target ownership
- confidence: sure

## Files read

packages/core/src/animation/poseHelpers.ts
packages/core/src/animation/poseTarget.ts
packages/core/src/animation/poseTransition.ts
packages/core/src/animation/reflow.ts
packages/core/src/animation/reflowGlide.ts
packages/core/src/animation/rewind.ts

<!-- done: 9 findings, files read: 6 -->
