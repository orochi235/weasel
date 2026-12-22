## Rig axis documentation promises joint-name selection that can throw

- where: packages/animator/src/rig/skeletonAxes.ts:17 (jointAxes)
- scenario: A rig has joints named arm and arm.rotation, as in this comment. Selecting arm.rotation through a hold on rig.target throws because that string also names arm's rotation axis. The comment directs readers to pass the joint names themselves and should show using the numeric indexes from jointAxes when names collide.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/skeletonAxes.ts, packages/animator/src/rig/solveIk.ts
- size: line
- cause: joint-name example omits target axis ambiguity
- confidence: sure

## IK can settle at a nonoptimal angle under uneven parent scale

- where: packages/animator/src/rig/solveIk.ts:169 (createChain, aim)
- scenario: Give the sole chain joint a parent scaled (2, 1), a unit tip along +x and a target at (1.5, 0.5) relative to its pivot. The target is inside the tip ellipse. Aiming along the inverse-transformed target ray puts the tip at about (1.664, 0.555), whereas turning to 0.65 radians puts it at about (1.592, 0.605), closer in skeleton space. Repeated sweeps return to the former angle.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts
- size: function
- cause: CCD minimizes angular error in parent space
- confidence: sure

## IK cannot turn a child of a flattened parent even when the goal is reachable

- where: packages/animator/src/rig/solveIk.ts:170 (createChain, aim)
- scenario: Set a parent joint's animated scaleY to zero while scaleX stays 1. Solve for its child at the parent's origin with a unit tip along +x and target (0.5, 0). The child can reach the goal by turning 60 degrees, but aiming always returns early when inverting the flattened parent, and the stalled pose is restored.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts
- size: function
- cause: aiming requires an invertible parent transform
- confidence: sure

## A delayed stagger item can make the stagger wait for its own completion

- where: packages/animator/src/stagger.ts:279 (runStagger)
- scenario: Save the returned stagger handle and have a delayed factory return that handle, for example by returning the wrong captured handle while reusing a running animation. The supervisor owns that ID, so the item is counted as running and subscribes to the stagger's completion. The stagger stays active after every other item completes and can only be retired externally. The factory result should be rejected.
- evidence: read
- severity: low
- fix: packages/animator/src/stagger.ts
- size: line
- cause: ownership check allows the supervising handle itself
- confidence: sure

## Fluent stagger overloads accept targetless items in a mixed array

- where: packages/animator/src/staggerTypes.ts:96 (StaggerItemTweenOptions, StaggerItemSpringOptions)
- scenario: Pass a (Target<number> | string)[] with one target and one label to stagger, then call tween({ to: 10, ms: 200 }) or spring({ to: 10 }). The target overload typechecks because the conditional type discards the string member, but the builder immediately throws because it needs a target for every item. The implicit-target overload should require every item to be a target.
- evidence: read
- severity: medium
- fix: packages/animator/src/staggerTypes.ts
- size: design
- cause: conditional type distributes over item union
- confidence: sure

## A queued stagger start can run after the animator is paused or reversed

- where: packages/animator/src/stagger.ts:130 (CompositeHandle.fireDue)
- scenario: On the frame a delayed item becomes due, an animation tick or completion callback later in that frame pauses the animator or changes its global rate to negative. The supervisor already queued the stagger callback for after all ticks, and fireDue still starts the item from the old forward timestamp if another child is running. It should defer the start while paused and avoid starting pending items while rewinding.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts, packages/animator/src/supervisor.ts
- size: function
- cause: queued start only rechecks the local paused flag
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

<!-- done: 6 findings, files read: 11 -->
