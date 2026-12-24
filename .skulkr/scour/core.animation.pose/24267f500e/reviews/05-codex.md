## Spring records history before validating its starting pose
- where: packages/core/src/animation/poseHelpers.ts:174 (springPose)
- scenario: Spring a polygon to another pose with the same number of points and pass a saved pose from before a point was added as `from`. The preflight accepts the destination, the transform op writes it and enters history, and the animator then rejects the starting axes. A refused move should leave the document and history alone.
- evidence: read
- severity: medium
- fix: —
- size: line
- cause: preflight omits the resolved starting pose
- confidence: sure

## A removed node's active target can write into a replacement with the same ID
- where: packages/core/src/animation/poseTarget.ts:209 (scenePoseTarget)
- scenario: Delete a node during a tween and restore it with undo before the next frame. The cached active target still addresses that ID. If the restored pose equals the last committed destination, overwrite detection accepts it as the original and the old run keeps showing its override on the restored node. A replacement also inherits the active target's old axes even if its pose has a different shape.
- evidence: read
- severity: low
- fix: —
- size: design
- cause: active targets track an ID without tracking node lifetime
- confidence: likely

## Reflow keeps an animator tick listener after completed preview glides
- where: packages/core/src/animation/reflow.ts:142 (makeGlides)
- scenario: Call `glide` to place a sibling in a temporary slot and let the move finish. The override must stay at the slot, but `onDone` returns before releasing the animator subscription. The transition still receives every unrelated animator tick while all its previews are stationary.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: subscription lifetime follows retained overrides instead of active animations
- confidence: sure

## A refused reflow glide leaves an override installed
- where: packages/core/src/animation/reflow.ts:148 (makeGlides)
- scenario: Call `settle(id, { from })` for a polygon using its saved pose from before a point was added. Claim installs the saved pose as an override and run subscribes to ticks. The animator rejects the destination's different axis count, leaving the old polygon visible and the listener installed after the call throws.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/reflowGlide.ts
- size: function
- cause: claims the override before validating animation startup
- confidence: sure

## Rewind restarts a path motion at the start of the full path
- where: packages/core/src/animation/rewind.ts:89 (rewindingTween)
- scenario: Use the documented `pathMotion` geometry with `tweenPose` and enable rewind. Undo halfway along the path. The reverse leg passes the original interpolator a fresh progress of zero, which places the node at the start of the entire path, even though the reverse leg supplies the halfway pose as its starting pose. The return should begin at the halfway point and traverse the portion already traveled.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: reverse legs reuse a full-path interpolator with leg-local progress
- confidence: sure

## Undo can cancel unrelated moves on the same pose target
- where: packages/core/src/animation/rewind.ts:95 (rewindingTween)
- scenario: Start a long tween and then a second rewind-enabled tween on the same node. Undo the second while both are active. Both are supported by the additive tween API, but turning the second around calls `target.stop` and removes the first tween's remaining motion as well. The other handle should remain active.
- evidence: read
- severity: medium
- fix: packages/animator/src/engine/offsetTween.ts
- size: design
- cause: target-wide stop used to replace one leg
- confidence: sure

## Reversing on undo drops the animation handle's time scale
- where: packages/core/src/animation/rewind.ts:81 (rewindingTween)
- scenario: Set the handle's time scale to 0.5 during a rewind-enabled tween and undo mid-flight. The handle now delegates to a newly created tween with the default time scale, so the return runs at full speed. The spring path replaces its handle the same way.
- evidence: read
- severity: low
- fix: —
- size: function
- cause: replacement handles do not inherit playback rate
- confidence: sure

## Removing a group leaves its descendants' glides running
- where: packages/core/src/animation/poseTransition.ts:65 (bindPoseTransition)
- scenario: Start a pose glide on a child and delete its parent group before the glide finishes. The scene reports the group as the removal root and includes the child in its descendant tree. The binding stops only the root. The child's animation keeps going after deletion and its retained glide entry can survive indefinitely if it was a preview glide on the shared transition.
- evidence: read
- severity: medium
- fix: packages/core/src/core/scene/poseWrites.ts
- size: function
- cause: removal handling visits only roots
- confidence: sure

## Rejected pose writes can leave a glide heading to an obsolete destination
- where: packages/core/src/animation/poseTransition.ts:71 (bindPoseTransition)
- scenario: Directly move a node from x=0 to x=100 so the default seat glides it, then use a keyboard nudge that writes x=110 through an op halfway through. The default predicate skips the op but leaves the old override moving toward x=100. The node reaches the obsolete destination before snapping to x=110. The skipped write should be shown immediately when it supersedes a glide owned by this binding.
- evidence: read
- severity: medium
- fix: —
- size: function
- cause: filtered writes leave the previous transition running
- confidence: sure

## Files read

packages/core/src/animation/poseHelpers.ts
packages/core/src/animation/poseTarget.ts
packages/core/src/animation/poseTransition.ts
packages/core/src/animation/reflow.ts
packages/core/src/animation/reflowGlide.ts
packages/core/src/animation/rewind.ts

<!-- done: 9 findings, files read: 6 -->
