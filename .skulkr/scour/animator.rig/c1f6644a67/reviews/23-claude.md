# Findings: animator.rig

## A stalled IK sweep is only nudged one way, so a straight chain whose knees bend the other way never folds
- where: packages/animator/src/rig/solveIk.ts:250 (nudge), with the stop rule in `sweep` at :276
- scenario: three joints `a`, `b`, `c` straight along +x, 10-unit links, tip (10, 0), empty pose, `limits: { b: {min: 0, max: 2.5}, c: {min: 0, max: 2.5} }` (ordinary one-way knees), target (25, 0). The first sweep stalls at distance 5. `nudge` always tries `+0.5` on the root first, and the root is free, so `-0.5` is never tried. From +0.5 the target needs `b` and `c` to turn negative, which their limits refuse; the root turns back to 0, the same stall is met at distance 5, and `d >= stall.distance - 1e-9` ends the solve. Result: `reached: false`, `distance: 5`, chain still straight. The target is reachable (root negative, `b` and `c` positive), and the same chain with the limits mirrored to `{min: -2.5, max: 0}` does solve.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts, packages/animator/src/rig/solveIk.test.ts
- size: function
- cause: only one nudge direction is tried before the stall is taken as final
- confidence: sure

## A straight chain of three or more joints cannot reach a target on its own root pivot
- where: packages/animator/src/rig/solveIk.ts:250 (nudge)
- scenario: three joints straight along +x from the origin with links 2, 1.5 and 1, no limits, target (0, 0), the root's pivot. CCD folds the last two joints by half turns and stalls collinear with the tip at (-0.5, 0). `nudge` turns the first joint that can turn, the root, but the target is the root's pivot, so the whole chain turns rigidly about the target: every joint still aims true and the distance is unchanged. The next stall is no nearer, so the sweep stops with `reached: false`, `distance: 0.5`. The target is reachable, since links 2, 1.5 and 1 close a triangle. Nudging any joint but the root would leave the dead point.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts, packages/animator/src/rig/solveIk.test.ts
- size: function
- cause: the nudge turns the root even where that cannot change the chain's relation to the target
- confidence: sure

## `pole` is silently ignored for a two-joint chain under an uneven or sheared frame
- where: packages/animator/src/rig/solveIk.ts:322 (solveIk)
- scenario: a two-joint arm in a skeleton whose `frame` is stretched (a rig node resized to twice its width, the case `Skeleton.frame` exists for), solved with `pole` on one side of the root-to-target line and the arm posed bent to the other side. `c.similar()` is false, so the solve goes straight to `sweep`, which never reads `options.pole`: the elbow settles on whichever side CCD leads it to, and moving the pole to the other side changes nothing. `SolveIkOptions.pole` promises that on a two-joint chain "the middle joint bends toward this point", with no exception. The function's doc says CCD alone solves here, but not that the pole is dropped. `similar()` also tests the last joint's own frame, so an uneven scale on the forearm alone loses the pole too, though that scale is applied before the forearm's rotation and cannot change either link's length as the joints turn.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts, packages/animator/src/rig/solveIk.test.ts
- size: function
- cause: the pole is read only in the analytic two-joint path
- confidence: sure

## `motionsFromRest` throws for a singular joint nothing follows, where `bindRig` accepts the same skeleton
- where: packages/animator/src/rig/skin.ts:29 (motionsFromRest)
- scenario: a skeleton with a joint at `scaleX: 0` in its bind (an attachment that grows in when posed) which no skin weighs. `skinPath(path, skin, motionsFromRest(skeleton, world))` throws `joint "…" is singular at the bind pose`, though the path follows only other, invertible joints. The throw also comes before `world.get(name)` is read, so a joint left out of `world` throws as well. Core's `bindRig` asks for a rest inverse only of the joints its members follow (packages/core/src/animation/rig/bindRig.ts:191-192), and `skinPath` documents that a joint weighing nothing needs no motion, so the same rig draws through `bindRig` and throws through the pure functions.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/skin.ts, packages/animator/src/rig/skin.test.ts
- size: function
- cause: every joint's inverse is required up front rather than only those used
- confidence: sure

## Files read
packages/animator/src/rig/autoSkin.ts
packages/animator/src/rig/ikAngle.ts
packages/animator/src/rig/mirrorPose.ts
packages/animator/src/rig/resolveSkeleton.ts
packages/animator/src/rig/skeletonAxes.ts
packages/animator/src/rig/skeletonEdits.ts
packages/animator/src/rig/skin.ts
packages/animator/src/rig/solveIk.ts
packages/animator/src/rig/types.ts
packages/animator/src/rig/weightEdits.ts

<!-- done: 4 findings, files read: 10 -->
