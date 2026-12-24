## Rewind through a curved pose interpolation follows a different path
- where: packages/core/src/animation/rewind.ts:89 (rewindingTween)
- scenario: Tween from x=0 to x=100 with linear easing and a custom geometry lerp whose y adds 80*t*(1-t) to the linear interpolation. Undo at 50 ms. At 25 ms on the way back the original pose was (25,15), but the new lerp between (50,20) and (0,0) gives (25,30). Rewind promises to retrace the poses already shown.
- evidence: read
- severity: medium
- size: function
- cause: restart interpolation instead of sampling the original path
- confidence: sure

## Rewind ends immediately on an initial easing plateau even with travel still pending
- where: packages/core/src/animation/rewind.ts:72 (rewindingTween)
- scenario: Animate a node committed at x=0 with from.x=-20, to.x=100, ms=400 and easing {steps: 4}. Undo 50 ms in. The node is still shown at -20, but done is zero and rewind drops the override immediately. It should preserve the initial plateau of the reversed trip before returning to the document pose.
- evidence: read
- severity: low
- size: function
- cause: treating eased progress as both remaining time and distance
- confidence: sure

## A direct animation can still target a node after it has been deleted
- where: packages/core/src/animation/poseTarget.ts:208 (scenePoseTarget)
- scenario: Start a long tween on a node, remove it, and dispatch a delayed second tween before the first finishes. The lookup returns the active target for the absent id even though its documented result is undefined. The second call can schedule a move whose setter silently writes nothing and whose override is published under a missing id.
- evidence: read
- severity: medium
- size: function
- cause: active cache hit precedes the node existence check
- confidence: sure

## Turning the pose transition seat off can leave an old ghost over a restored node
- where: packages/core/src/animation/poseTransition.ts:93 (usePoseTransition)
- scenario: Remove a node with exit animation, disable poseTransition, then undo before the exit finishes. The hook still hands the departure to the canvas ghost layer but has stopped listening to pose writes, so recall never sees the restored id. The restored node and its ghost can both be visible until the old transition finishes.
- evidence: read
- severity: medium
- size: function
- cause: seat-scoped subscription with component-scoped ghost cleanup
- confidence: sure

## Pose targets lose axis names and quaternion rotation blocks
- where: packages/core/src/animation/poseTarget.ts:54 (liveAxes)
- scenario: Use sceneClipTargets to bind a rect pose track with axes ['x']. RECT_POSE_DESCRIPTOR names that axis, but liveAxes omits names and paths, so the animator's named-axis resolver rejects the track. The same wrapper omits rotations from a descriptor that declares quaternion blocks, so those axes are mixed as independent scalars.
- evidence: read
- severity: medium
- size: line
- cause: incomplete forwarding of TargetAxes metadata
- confidence: sure

## A running pose animation can reattach itself after the scene loads a replacement node
- where: packages/core/src/animation/poseTarget.ts:118 (build)
- scenario: Save the scene after a tween commits x=100 while its override still shows x=40. Load that snapshot into the same scene before the tween finishes. loadState clears view overrides and replaces the nodes. At the next frame the replacement's stored x=100 still matches mine, so show installs the pre-load tween's override on the new node and draws it short of the loaded pose.
- evidence: read
- severity: medium
- size: design
- cause: override reinstallation ignores the scene reset
- confidence: sure

## A spring can record and apply a transform before rejecting its start pose
- where: packages/core/src/animation/poseHelpers.ts:174 (springPose)
- scenario: Use a path pose target for a rectangle and pass an explicit polygon as from while to is another rectangle. Path allows both values, and the target correctly rejects the polygon against the rectangle's axis mapping. springPose validates to and tuning only, so the op has already moved the rectangle and opened an undo entry when animator.spring rejects from. A refused animation should leave the scene and history alone.
- evidence: read
- severity: medium
- size: line
- cause: actual spring start omitted from preflight
- confidence: sure

## The per-frame pose fallback records history even with recordOp disabled
- where: packages/core/src/animation/poseHelpers.ts:147 (tweenPose, with the same issue in springPose)
- scenario: Use sceneToAdapter with a descriptor that supplies lerp for a nested pose and no numeric axes, the documented fallback. Run tweenPose or springPose with recordOp:false. Every frame calls the adapter's setPose, which delegates to the tracked scene.setPose. The caller still gets undo entries, and with default options undoing one frame does not restore the initial pose.
- evidence: read
- severity: medium
- size: design
- cause: the fallback uses the tracked setter for presentation frames
- confidence: sure

## Changing the command stream of an animated path can strand a stale pose override
- where: packages/core/src/animation/reflow.ts:148 (run)
- scenario: Use a pose transition with pathPoseDescriptor, then replace a polygon's pose with one that has an extra vertex. settle installs the old polygon as an override and subscribes to ticks before animator.tween checks the destination. The descriptor maps the new command stream to an empty axis vector against the old mapping, so the tween throws. The override still shows the old polygon and no animation exists to release it. The pose change should snap when the two shapes cannot be interpolated.
- evidence: read
- severity: medium
- size: function
- cause: claim and subscription precede animation validation without rollback
- confidence: sure

## An unchanged reflow request cannot recover a dropped override
- where: packages/core/src/animation/reflow.ts:200 (glide)
- scenario: Let a non-settling glide land at a temporary layout slot, clear the scene overrides, then explicitly request that same slot again. The cached glide answers onCourse even though its entry is absent from the override table, so the early return skips claim and the node stays at its document pose. A settle already heading home can skip reclaiming its override for the same reason.
- evidence: read
- severity: medium
- size: function
- cause: on-course check ignores override ownership
- confidence: sure

## Canceling a departure through its animation key can leave a ghost indefinitely
- where: packages/core/src/animation/reflow.ts:142 (run)
- scenario: Remove a node with an exit transition and run animator.cancelAll() or cancelKey('reflow:' + id) halfway through its fade. Cancellation retains the glide ply and skips onDone. The departure table only forgets ghosts whose ply has gone, so a partially opaque ghost and its glide remain until recall or disposal instead of completing teardown.
- evidence: read
- severity: medium
- size: function
- cause: settle cleanup only runs on successful completion
- confidence: sure

## A rewind loses its speed setting when it turns
- where: packages/core/src/animation/rewind.ts:81 (rewindingTween and rewindingSpring)
- scenario: Call handle.setTimeScale(2) on a rewinding tween, let it move, then undo during the trip. The reverse leg is registered as a fresh animation with its default local scale and the following handle now reports that scale. The move was set to run at double speed, but it returns at single speed.
- evidence: read
- severity: medium
- size: function
- cause: replacement legs do not inherit the current handle's time scale
- confidence: sure

## Redo during rewind does not recognize a destination snapped by the scene
- where: packages/core/src/animation/rewind.ts:44 (holds)
- scenario: In a scene with a stored size quantizer such as the output-grid rule, tween to a width between dots with rewind:true. Undo mid-flight, allow a reverse frame, then redo before the node arrives back. Redo writes the snapped width. holds compares it with the raw requested width so the reverse leg never turns forward and the pose snaps to the redone destination when the reverse override drops.
- evidence: read
- severity: medium
- size: design
- cause: history recognition compares against requested rather than stored endpoints
- confidence: sure

## A write excluded by the pose-transition filter can remain hidden until the previous glide ends
- where: packages/core/src/animation/poseTransition.ts:71 (bindPoseTransition)
- scenario: Start a direct pose write that glides from x=0 to x=100. While it is still moving, commit a setPose op to x=200. The default filter excludes ops, but the old transition still owns its pose override. The node continues gliding toward 100 and then snaps to 200. With no other writer showing the node, the excluded write should take effect immediately.
- evidence: read
- severity: medium
- size: line
- cause: rejected writes skip retargeting and preserve the obsolete override
- confidence: sure

## Coalesced animation history can bypass rewind entirely
- where: packages/core/src/animation/poseHelpers.ts:80 (recordTransformOp)
- scenario: Enable coalesceWindowMs and start two rewinding springs on one rect within the window, first from x=0 to x=100 and then to x=200. Both ops use transform:<id> and coalesce, so undo during the second spring restores x=0. The second spring only recognizes x=100 as its undo endpoint and the first spring was interrupted. The node snaps to x=0 instead of springing back.
- evidence: read
- severity: medium
- size: design
- cause: rewind endpoints are per move while history merges the moves
- confidence: sure

## Rewinding one additive tween cancels every other animation on its target
- where: packages/core/src/animation/rewind.ts:95 (rewindingTween)
- scenario: With separate history entries, start a slow pose tween, then add a second tween with rewind:true while the first is still moving. Undo the second tween. Its onTick supplies that tween's own contribution as the new leg's starting value, and target.stop discards both moves. The older animation loses its completion callback and its remaining offset disappears from the pose on screen at the turn.
- evidence: read
- severity: medium
- size: design
- cause: taking over the entire target using a single voice's pose
- confidence: sure

## Playing a forward rewind leg backward can call arrival at the wrong end
- where: packages/core/src/animation/rewind.ts:90 (rewindingTween)
- scenario: Start a rewind-enabled tween with onDone, let it travel partway and call handle.setTimeScale(-1). The animator runs the first leg back to from and dispatches its completion. rewindingTween forwards onDone despite its contract to call it only on arrival at to.
- evidence: read
- severity: low
- size: function
- cause: callback selection checks leg direction without considering playback direction
- confidence: sure

## Changing reflow geometry mixes the old axis mapping with the new interpolation
- where: packages/core/src/animation/reflowGlide.ts:61 (animateGlide)
- scenario: Start a glide using a descriptor whose axes project a rect onto x only, then update useAnimatedReflow to a descriptor that projects onto y and retarget the same node. The next glide reads the new options but still uses the target built from the old descriptor. It snaps in y with the committed slot and animates x, whereas the new geometry should make y travel.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/reflow.ts
- size: function
- cause: glide targets keep the first descriptor even as options change
- confidence: sure

## Files read

packages/core/src/animation/poseHelpers.ts
packages/core/src/animation/poseTarget.ts
packages/core/src/animation/poseTransition.ts
packages/core/src/animation/reflow.ts
packages/core/src/animation/reflowGlide.ts
packages/core/src/animation/rewind.ts

<!-- done: 18 findings, files read: 6 -->
