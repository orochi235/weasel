## Skinning loses subpixel corners when it moves an already-rebased path far from its bind origin
- where: packages/animator/src/rig/skin.ts:103 (skinPath)
- scenario: Use the far rectangle from skin.test.ts at x = 10,000,000.25 and width 1.25. Give all four points full weight on a joint that turns half a revolution around (0, 0). The result should still have width 1.25, but subtracting the old positive origin from the new negative positions yields local coordinates around -20 million, where Float32 rounds to multiples of 2. Choosing an origin near the moved corners preserves their spacing.
- evidence: read
- severity: medium
- size: function
- cause: bind origin reused after movement
- confidence: sure

## IK cannot steer the tip toward the pivot under an unevenly scaled parent
- where: packages/animator/src/rig/solveIk.ts:175 (createChain)
- scenario: Give a single-joint chain a parent scaled 2 horizontally and 1 vertically, a local tip at (1, 0), and a target at the joint pivot. A quarter turn would reduce error from 2 to 1. Every CCD aim skips turning toward the pivot. The fallback nudges advance by 0.5 radians until they stop improving, then keep the 1.5 radian pose with a residual error above 1.
- evidence: read
- severity: medium
- size: design
- cause: parent-space angular aiming assumes world-space distance is rotation invariant
- confidence: sure

## The documented joint weight fallback omits the unweighted result at zero
- where: packages/animator/src/rig/weightEdits.ts:8 (setJointWeights)
- scenario: Set the only joint's weight at a point to zero with no heir. The contract says the point goes wholly to that joint and still sums to 1. The implementation and test clear its binding, so skinning leaves the point at rest. Document the zero-weight exception so remove brush callers can predict when they need an heir.
- evidence: read
- severity: low
- size: line
- cause: documentation omits zero-weight branch
- confidence: sure

## The documented skeleton axis selector throws when a dotted joint name matches an axis
- where: packages/animator/src/rig/skeletonAxes.ts:35 (skeletonAxes)
- scenario: Build a skeleton with joints named arm and arm.rotation as in the jointAxes documentation. Use skeletonAxes with createTarget, then select axes: ['arm.rotation'] as the axis selector documentation shows for rotations. axisIndexes rejects the name because it refers to both arm's rotation and the other joint's subtree. Document this ambiguity and the numeric axis alternative.
- evidence: read
- severity: low
- size: line
- cause: selector example omits documented ambiguity in the resolver
- confidence: sure

## Pausing from an immediately due stagger item still starts the remaining items
- where: packages/animator/src/stagger.ts:289 (runStagger)
- scenario: Start a keyed stagger with two items at delay 0. Inside the first factory call animator.pauseKey for the stagger. The second factory still runs immediately and can commit a target or run startup side effects while paused. Giving both factories the same positive delay instead causes fireDue to defer the second until resume.
- evidence: read
- severity: medium
- size: function
- cause: initial dispatch bypasses the pause check between items
- confidence: sure

## A nested stagger that starts late can replay due factories out of chronological order
- where: packages/animator/src/stagger.ts:268 (runStagger)
- scenario: Let an outer stagger item come due 12 ms before the current frame and return an inner stagger whose item delays are [10, 0]. Both inner items are already due. The inner factory for 10 ms runs first, then the one for 0 ms. An inner stagger started on time invokes the 0 ms factory first, and fireDue also sorts due items by delay. This changes the order of callbacks and target writes depending on frame timing.
- evidence: read
- severity: medium
- size: function
- cause: initial catch-up iterates input order instead of due-time order
- confidence: sure

## A stagger factory error is replaced by an earlier child's cancellation error
- where: packages/animator/src/stagger.ts:278 (runStagger)
- scenario: Have the first factory return a running tween whose onCancel throws and the second factory throw while starting. The stagger cancels its children, and composite.cancel throws before the original factory error can be rethrown. The caller sees the cleanup failure despite the documented promise to propagate the factory failure.
- evidence: read
- severity: low
- size: function
- cause: throwing cleanup precedes the original rethrow
- confidence: sure

## Implicit stagger target options accept values that only fit one member of a mixed target array
- where: packages/animator/src/staggerTypes.ts:96 (StaggerItemTweenOptions, StaggerItemSpringOptions)
- scenario: Stagger an array inferred as (Target<number> | Target<{ x: number }>)[] and call .tween({ to: 10, ms: 100 }) or .spring({ to: 10 }). The options match the numeric member of the distributive conditional. Runtime applies the same numeric destination to the object target as well, whose axes reject it. Each accepted implicit-target option must work for all items or express the correspondence between each item and its destination.
- evidence: read
- severity: medium
- size: design
- cause: distributive options union validates against just one target type
- confidence: sure

## Files read
packages/animator/src/rig/skeletonAxes.ts
packages/animator/src/rig/skeletonEdits.ts
packages/animator/src/rig/skin.ts
packages/animator/src/rig/solveIk.ts
packages/animator/src/rig/types.ts
packages/animator/src/rig/weightEdits.ts
packages/animator/src/slew.ts
packages/animator/src/stagger.ts
packages/animator/src/staggerTypes.ts
packages/animator/src/supervisor.ts
packages/animator/src/tableMoves.ts

<!-- done: 8 findings, files read: 11 -->
