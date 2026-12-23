## A refused spring can still commit its destination and add an undo entry
- where: packages/core/src/animation/poseHelpers.ts:174 (springPose)
- scenario: Supply a polygon spring with a valid destination of the current point count and an explicit start copied from a version of that polygon with one fewer point. Both are valid poses. The preflight checks the destination only, then applies the transform op. Animator rejects the start axes, leaving the document at the destination with an undo entry for a move that never ran.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: spring preflight omits the resolved start pose
- confidence: sure

## Pose targets discard quaternion rotation blocks
- where: packages/core/src/animation/poseTarget.ts:54 (liveAxes)
- scenario: Map a 3D pose's orientation to a quaternion using a descriptor whose axes declare a rotations block, then tween from the identity to a half turn. The wrapper drops rotations before creating the target. The animator blends the four components as separate scalar axes, yielding a non-unit quaternion between the endpoints instead of a unit rotation.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: live axes forward angles but omit rotation metadata
- confidence: sure

## A rejected pose transition leaves a visible override installed
- where: packages/core/src/animation/reflow.ts:148 (run)
- scenario: With the path pose descriptor, enable pose transitions and replace a triangular polygon's pose with a quadrilateral pose by a direct scene call. The transition claims the triangle as an override and subscribes to ticks before the animator rejects the incompatible destination axes. The document has the quadrilateral, but painting and picking still see the triangle and no animation will clear it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: override claim and subscription precede animation validation without rollback
- confidence: sure

## Canceling a settling glide leaves the node overridden indefinitely
- where: packages/core/src/animation/reflow.ts:142 (run)
- scenario: Settle a node from its displaced position toward its document pose and call the documented animator.cancelKey('reflow:<id>') halfway through. Canceling suppresses onDone, the only asynchronous release path. The node keeps showing its stopped offset and the transition keeps its tick subscription even though no glide can finish.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/reflowGlide.ts
- size: function
- cause: settling cleanup only handles successful completion
- confidence: sure

## Reversing an additive tween cancels the other moves on the node
- where: packages/core/src/animation/rewind.ts:95 (rewindingTween)
- scenario: Start a long tween, then start a shorter rewind-enabled tween on the same node while the first is still running. Undo the second. The reversal calls stop on the entire target, canceling the first tween as well, even though the two moves were launched additively and the first move has not been undone.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reversal stops every animation on the target
- confidence: sure

## Redo after a partial rewind can miss the original trajectory
- where: packages/core/src/animation/rewind.ts:85 (rewindingTween)
- scenario: Start a linear 100 ms move with document x=0, explicit from x=20, and destination x=100. Reverse at 50 ms, when x=60, then turn forward again 25 ms into that return. The node is now at x=30, although it originally passed x=40 at the same point in the move. Scaling the leg easing assumes both legs share their original endpoints, but the return substitutes the undo pose for the explicit visible start.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: reversing with a different start pose loses the original path parameterization
- confidence: sure

## A canvas carries departure ghosts into a replacement scene
- where: packages/core/src/animation/poseTransition.ts:92 (usePoseTransition)
- scenario: Remove a node with an exit animation, then swap the scene prop on the same SceneCanvas while the ghost is moving. The ghost is still drawn over the replacement scene. If a node with the same ID is then inserted in the replacement scene, its entrance recalls the old scene's ghost and uses the old pose.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: the ghost store outlives its scene
- confidence: sure

## Named axes from pose descriptors cannot be selected on their targets
- where: packages/core/src/animation/poseTarget.ts:63 (liveAxes)
- scenario: Build a scene pose target for a rectangle and give an animator track on it axes ['x']. The rectangle descriptor names x, but the live wrapper drops names and paths, so axis resolution throws that the target has no names.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: axis-selection metadata is omitted by the wrapper
- confidence: sure

## A rewind loses the playback rate set on its handle
- where: packages/core/src/animation/rewind.ts:81 (rewindingTween)
- scenario: Slow a rewind-enabled tween through its returned handle with setTimeScale(0.5), then undo mid-flight. The replacement leg uses the animator's default rate, so the same handle reports a different rate and the pose travels back at full speed. The spring leg replacement has the same issue.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement legs do not carry the previous handle's rate
- confidence: sure

## Files read

packages/core/src/animation/poseHelpers.ts
packages/core/src/animation/poseTarget.ts
packages/core/src/animation/poseTransition.ts
packages/core/src/animation/reflow.ts
packages/core/src/animation/reflowGlide.ts
packages/core/src/animation/rewind.ts

<!-- done: 9 findings, files read: 6 -->
