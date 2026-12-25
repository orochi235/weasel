## A stalled IK sweep is nudged one way only, so a straight chain with one-way limits never folds to a target it can reach
- where: packages/animator/src/rig/solveIk.ts:250 (nudge), with the break in `sweep` at :276
- scenario: joints a, b, c, each link 10 along +x, tip (10, 0), pose `{}`, target (25, 0), limits `{ b: {min: 0, max: 2}, c: {min: 0, max: 2} }` (finger/knee-style joints that bend one way). The first sweep turns nothing and stalls at distance 5. `nudge` turns a by +0.5, which puts the target on the side b and c cannot bend toward: both stay clamped at 0 and a turns back to 0. The next sweep stalls at 5 again and `sweep` breaks, answering `reached: false, distance: 5`. The target is reachable inside the limits, with b = c = 41.4 degrees and a about -41.4 degrees. Turning a by -0.5 would have found it. The same chain with limits `{min: -2, max: 0}` does reach, so the answer depends on the sign of the limit.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts, packages/animator/src/rig/solveIk.test.ts
- size: function
- cause: `-NUDGE` is tried only when `+NUDGE` cannot turn the joint, and the second stall ends the search
- confidence: sure

## A chain of three or more joints cannot leave a stall when the target is on its root joint
- where: packages/animator/src/rig/solveIk.ts:250 (nudge)
- scenario: a straight arm with links 10, 8 and 3 (joints at 0, 10 and 18, tip (3, 0)), pose `{}`, no limits, target (0, 0), a hand brought to its own shoulder. The sweeps fold the chain along its line until the tip is at -1, where every joint aims true. `nudge` always turns the first joint that can turn, which is the root. Its pivot is the target, so the whole chain turns rigidly about the target and nothing changes relative to it. The next sweep stalls at the same distance and `sweep` breaks, answering `reached: false, distance: 1`. Links 10, 8 and 3 close into a triangle, so distance 0 is reachable. Turning the second joint instead would break the symmetry.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts, packages/animator/src/rig/solveIk.test.ts
- size: function
- cause: only the root is nudged, and a turn about the target is no perturbation
- confidence: sure

## A two-joint chain drops `pole` and the input bend when only its last joint is scaled unevenly
- where: packages/animator/src/rig/solveIk.ts:157 (createChain `similar`), used at :322 (solveIk)
- scenario: shoulder and elbow with 10-unit links, pose `{ elbow: { scaleX: 1.2 } }` (a stretched forearm), target (14, 0), `pole` (7, 10) or (7, -10). `similar()` tests every joint's world, the last one's included, so the solve goes to CCD alone. CCD never reads `pole`, so both poles give the same elbow side. At scaleX 1 the two poles give opposite sides, so animating a forearm's stretch from 1 makes the elbow jump. The last joint's own scale is applied before its rotation, so neither link's length changes as the chain turns, and the reach and the triangle still hold. Only the base and the joints before the last need to be similarities. Where a frame really is uneven, `pole` is still ignored without a word in its own option doc.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts, packages/animator/src/rig/solveIk.test.ts, docs/guide/content/reference/08-motion/07-rigs-and-skins.md
- size: line
- cause: similarity is required of the tip joint's frame, whose scale cannot vary a link's length
- confidence: sure

## `autoSkin` with `power: Infinity` answers NaN weights, so the path does not follow the rig
- where: packages/animator/src/rig/autoSkin.ts:76 (autoSkin)
- scenario: `autoSkin(path, skeleton, { power: Infinity })`, the limit of "higher keeps the bend closer to the joint", which should bind each point to its nearest bone. For the nearest bone the weight is `(nearest / distance) ** Infinity`, which is `1 ** Infinity`, and that is NaN in JavaScript. `total` is then NaN, and every kept weight of a point not on a bone is stored as NaN. `skinPath` counts only weights above 0, so those points stay at rest while the rig moves, and the saved skin turns to `null`s in JSON. A bone at the nearest distance should weigh 1.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/autoSkin.ts, packages/animator/src/rig/autoSkin.test.ts
- size: line
- cause: `1 ** Infinity` is NaN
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
