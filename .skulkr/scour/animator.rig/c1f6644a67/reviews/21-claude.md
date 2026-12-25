## `nudge` tries only +0.5 on the first free joint, so a straight chain whose joints bend one way never folds to a reachable target
- where: packages/animator/src/rig/solveIk.ts:252 (nudge), and the stop condition at :276 (sweep)
- scenario: three unit links along +x (`a`, `b`, `c`, tip `(1, 0)`), pose `{}`, target `(2.5, 0)`, limits `b` and `c` `{ min: 0, max: 1 }` (a finger or a tail that curls one way), `a` free. Sweep 1 turns nothing (distance 0.5), so `a` is nudged to +0.5. The target is now clockwise of the tip, so `c` and `b` both want a negative turn, their limits hold them at 0, and `a` turns straight back to 0. The second stall is no nearer, so the loop breaks: `reached: false`, `distance: 0.5`, pose still straight. The target is reachable (`1 + 2cos θ = 2.5` at about θ = 0.72 on both joints, near enough, with `a` turned to suit). The same chain with the limits mirrored to `{ min: -1, max: 0 }` does fold, since +0.5 is the direction that helps it. Nudging `a` by -0.5, or nudging `b`, would also work, but neither is ever tried: `by = -NUDGE` is reached only when the limit refuses +NUDGE on that joint. The existing "folds a straight chain" test has no limits.
- evidence: read
- severity: high
- fix: packages/animator/src/rig/solveIk.ts, packages/animator/src/rig/solveIk.test.ts
- size: function
- cause: one nudge direction and joint tried before the stall is called final
- confidence: sure

## An uneven scale on the last chain joint turns off the two-joint solution and drops `pole`, though it changes no link length
- where: packages/animator/src/rig/solveIk.ts:157 (createChain, `similar`)
- scenario: a two-joint arm whose forearm (last joint) has `scaleX: 1.2` in its bind or pose (squash and stretch, or a stretched hand), with a `pole`. `worlds.every(isSimilarity)` includes the last joint's world, so `similar()` is false and `solveIk` goes to CCD alone. A joint's scale applies before its own rotation (T·R·S), so the last joint's scale only fixes the tip vector's length, which stays constant as every chain joint turns. The triangle and the reach are still exact. As a result `pole` is ignored, the elbow bends whichever way CCD falls, the input bend is not kept, and a target out of reach gets CCD's partial straightening within 32 sweeps instead of the straight pose. Only the base and the worlds of joints before the last need to be similarities.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts, packages/animator/src/rig/solveIk.test.ts
- size: line
- cause: similarity test covers a frame nothing in the chain turns under
- confidence: sure

## `pole` is silently ignored for a two-joint chain under an uneven or sheared frame
- where: packages/animator/src/rig/solveIk.ts:322 (solveIk)
- scenario: a skeleton placed in a stretched node (`frame` scaled 2 by 1), a two-joint arm, and a `pole` above the root-to-target line. `!c.similar()` returns `sweep(...)`, which never reads `options.pole`. Two solves with poles on opposite sides return the same pose, so for one of them the elbow is on the wrong side, with `reached: true`. `pole`'s own doc promises the middle joint bends toward it for a two-joint chain and states no exception; the function doc says only that "CCD alone solves". Stretching the rig node therefore can flip a knee that was correct before. The sweep could be seeded from the pole's side, or its result checked against it.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts, packages/animator/src/rig/solveIk.test.ts
- size: design
- cause: option read on only one of the solver's paths
- confidence: sure

## A nudged pose that is nearer only by rounding replaces the stalled pose it should have kept
- where: packages/animator/src/rig/solveIk.ts:280 (sweep)
- scenario: a three-joint chain, `tolerance: 0` (accepted explicitly by `checkOptions`) and a large `iterations`, target well within reach. CCD converges until no joint turns by more than 1e-12, with a distance around 1e-14, which is still `> 0`. That counts as a stall, so the root is nudged by 0.5 rad and CCD converges again to a different pose, since three joints have a continuum of solutions. The loop breaks because the new distance is not nearer by 1e-9, but the restore below uses a strict `stall.distance < c.distance()`. If the second pose is nearer by 1e-15 it is kept, so the returned pose jumps away from the converged one on rounding noise, and can flicker between frames of a moving target. The function's doc says a nudge that leads back no nearer keeps the stalled pose; the restore should use the same 1e-9 margin as the break.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/solveIk.ts
- size: line
- cause: two thresholds for one "no nearer" decision
- confidence: likely

## `dropSkinJoints` leaves points that only the removed joint weighed with no weight, so they stay at rest while the rest of the shape moves
- where: packages/animator/src/rig/skeletonEdits.ts:89 (dropSkinJoints)
- scenario: arm skinned by `autoSkin` with `{ shoulder: [1, 0], elbow: [0, 1] }`. Removing `elbow` with `removeJoint`, then `dropSkinJoints(skin, removed)`, gives `{ shoulder: [1, 0] }`. Point 1 is now weighed by nothing, and `skinPath` leaves an unweighed point at its bind place, so moving or turning the shoulder tears the forearm's outline off the arm. The removed joint's surviving parent should take its share, as `setJointWeights` already does through `opts.heir` when a point's only weight is lowered. `dropSkinJoints` takes no heir and `removeJoint` does not name one, so a caller using the pair as documented cannot avoid it.
- evidence: read
- severity: medium
- fix: packages/animator/src/rig/skeletonEdits.ts, packages/animator/src/rig/skeletonEdits.test.ts, packages/rig/src/bone/boneActions.ts, docs/guide/content/reference/08-motion/07-rigs-and-skins.md
- size: design
- cause: removed joint's weight has no heir
- confidence: likely

## `autoSkin` with `power: Infinity` writes NaN weights, so the path never bends
- where: packages/animator/src/rig/autoSkin.ts:76 (autoSkin)
- scenario: `autoSkin(path, skeleton, { power: Infinity })`, the natural way to ask for the sharpest split (each point wholly on its nearest bone). For the nearest bone the ratio is 1, and in JavaScript `1 ** Infinity` is NaN, so its weight and the total are NaN and `weights[i] = NaN`. The other kept bone's weight is 0. Every point not lying exactly on a bone therefore weighs nothing in `skinPath` (`NaN > 0` is false) and stays at rest. It should weigh 1 on the nearest bone, with ties shared.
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

<!-- done: 6 findings, files read: 10 -->
