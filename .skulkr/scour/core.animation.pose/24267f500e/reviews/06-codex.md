## Spring start validation can fail after the history op has been applied

- where: packages/core/src/animation/poseHelpers.ts:174 (springPose)
- scenario: Spring a polygon to another pose with the current point count, supplying a visual start captured before a point was added. The preflight validates the destination but omits the supplied start. The history op applies, then animator rejects the incompatible start, leaving the document moved and an undo entry for a spring that never started.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/poseHelpers.ts
- size: line
- cause: preflight omits the actual start pose
- confidence: sure

## An excluded write can leave an old transition displaying stale motion

- where: packages/core/src/animation/poseTransition.ts:71 (bindPoseTransition)
- scenario: Start a direct scene move with the default pose transition, then apply an action pose op to the same node during the glide. The action write is excluded, so the transition keeps its override and continues toward the former destination before clearing and snapping to the action's pose. The excluded write should take effect without the old transition covering it.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/poseTransition.ts
- size: line
- cause: filter skips cleanup of an obsolete glide
- confidence: sure

## Disabling a pose-transition seat leaves its departure ghosts running

- where: packages/core/src/animation/poseTransition.ts:93 (usePoseTransition)
- scenario: Remove a node with an exit animation, then turn the seat off or replace the scene while the canvas component stays mounted. The subscription changes but the same departures container keeps the old ghost alive and returned to the render path until it finishes.
- evidence: read
- severity: low
- fix: packages/core/src/animation/poseTransition.ts
- size: function
- cause: departure lifecycle follows the component only
- confidence: sure

## Reflow keeps a settling override after animator cancellation

- where: packages/core/src/animation/reflow.ts:142 (run)
- scenario: Settle a node from x=0 toward its committed x=100 and call the documented animator.cancelKey('reflow:<id>') halfway through. Cancel skips onDone, so the map entry, override at the intermediate position, and animation tick subscription survive. Repeating this for distinct nodes retains one entry per canceled settle until explicit stop or dispose.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/reflow.ts, packages/core/src/animation/reflowGlide.ts
- size: function
- cause: cleanup only observes successful completion
- confidence: sure

## A refused reflow leaves its claimed override behind

- where: packages/core/src/animation/reflow.ts:148 (run)
- scenario: Replace a polygon pose with one that adds a point while pose transitions are enabled and the transition uses the path descriptor. The different point count makes animator reject the destination, but reflow has already installed the old pose override, stored the glide and subscribed to ticks. The node can keep showing the old polygon after the error.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/reflow.ts, packages/core/src/animation/reflowGlide.ts
- size: function
- cause: override and listener claimed before animation startup succeeds
- confidence: sure

## Existing reflow glides keep the old descriptor after a geometry option change

- where: packages/core/src/animation/reflow.ts:169 (start)
- scenario: Use a custom descriptor with axes and change the hook geometry to a descriptor that adds an axis while a drag is holding a sibling's glide. The next retarget reads the new interpolation option but keeps the old target and axes, so the newly animated field snaps or stays fixed. The hook promises option changes apply from the next glide.
- evidence: read
- severity: low
- fix: packages/core/src/animation/reflow.ts, packages/core/src/animation/reflowGlide.ts
- size: function
- cause: geometry lifetime differs between the target and its interpolation
- confidence: sure

## A retargeted fallback spring loses its velocity

- where: packages/core/src/animation/reflowGlide.ts:74 (animateGlide)
- scenario: Use a lerp-only descriptor for a structured pose and a spring reflow. Retarget while the node is moving. It keeps the current pose but cancels the old scalar spring and starts a fresh one from zero progress with no inherited velocity, despite the spring option promising a retarget starts at the speed the node was moving.
- evidence: read
- severity: low
- fix: packages/core/src/animation/reflow.ts
- size: design
- cause: fallback progress has no mapping between old and new pose velocities
- confidence: sure

## Rewinding a curved tween traces a different path

- where: packages/core/src/animation/rewind.ts:89 (rewindingTween)
- scenario: Supply a descriptor lerp that bows a horizontal move by adding 40*t*(1-t) to y. Undo halfway. The return leg runs the same lerp between the halfway pose and the document start, bending again instead of sampling the original curve backward. At the original quarter time, y is 7.5 pixels on the forward pass and 15 on the return.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rewind.ts
- size: function
- cause: each leg rebuilds interpolation between new endpoints
- confidence: sure

## Undo with an explicit visual start fails to retrace a linear tween

- where: packages/core/src/animation/rewind.ts:69 (rewindingTween)
- scenario: The document starts at (0,0), explicit from is (0,100), and the tween goes linearly to (100,100). Undo halfway. The return goes diagonally from (50,100) to (0,0), skipping the positions passed on the horizontal leg. The rewind contract says it travels along positions it passed, while the destination must still be the restored document pose.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rewind.ts
- size: design
- cause: visual path start and undo destination are conflated
- confidence: sure

## Rewind drops the handle's playback rate when it changes direction

- where: packages/core/src/animation/rewind.ts:81 (rewindingTween)
- scenario: Set a rewind-enabled tween's handle to 2x speed, then undo halfway. Its replacement leg starts at the default 1x speed and the same handle reports 1x. A caller adjusting the move's playback speed sees it reset on undo or redo. The spring replacement has the same issue.
- evidence: read
- severity: low
- fix: packages/core/src/animation/rewind.ts
- size: function
- cause: replacement handle does not inherit time scale
- confidence: sure

## Coalesced transform history defeats animation rewind

- where: packages/core/src/animation/poseHelpers.ts:80 (recordTransformOp)
- scenario: With a history coalesce window enabled, record a move from x=0 to x=100 and immediately start a rewind-enabled move from x=100 to x=200. The transform ops share a coalescing key. Undo of the merged entry restores x=0, while the new rewind recognizes only x=100 as its return destination, so the move stops or follows an older leg instead of rewinding to the actual undo pose.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/poseHelpers.ts, packages/core/src/animation/rewind.ts
- size: design
- cause: rewind uses pre-coalescing endpoints
- confidence: sure

## A topology edit leaves the active pose target unusable until a later frame

- where: packages/core/src/animation/poseTarget.ts:208 (scenePoseTarget)
- scenario: While a polygon translate tween runs, add a vertex and immediately start a tween of the newly edited polygon in the same event. Lookup returns the active target with the old axis count before checking the new shape. The new motion is refused even though its two endpoints have matching topology. After the old motion stops and lookup can rebuild, the same request succeeds.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/poseTarget.ts
- size: function
- cause: active cache hit bypasses shape and overwrite checks
- confidence: likely

## Rewinding one tween stops every move on the same target

- where: packages/core/src/animation/rewind.ts:95 (rewindingTween)
- scenario: Start a long tween and then add a second tween with rewind enabled and its own undo entry. Undo the second tween while both are still active. The second tween's callback calls target.stop, which drops all contributors, so the older tween loses its remaining motion and completion callback. Its contribution is also absent from the new leg's starting value, which comes from the second tween's own tick.
- evidence: read
- severity: medium
- fix: packages/core/src/animation/rewind.ts, packages/animator/src/engine/offsetTween.ts
- size: design
- cause: per-move rewind uses target-wide stop
- confidence: sure

## A completed preview keeps the reflow tick subscription active

- where: packages/core/src/animation/reflow.ts:143 (run)
- scenario: Let a non-settling glide reach its preview slot. Its override correctly remains held, but onDone returns before checking whether the last running animation ended. Each unrelated animator tick still invokes this transition's subscription while it holds a static preview, including throughout a paused drag.
- evidence: read
- severity: low
- fix: packages/core/src/animation/reflow.ts
- size: function
- cause: installed overrides are used as the measure of running animations
- confidence: sure

## Files read

packages/core/src/animation/poseHelpers.ts
packages/core/src/animation/poseTarget.ts
packages/core/src/animation/poseTransition.ts
packages/core/src/animation/reflow.ts
packages/core/src/animation/reflowGlide.ts
packages/core/src/animation/rewind.ts

<!-- done: 13 findings, files read: 6 -->
