## solveIk leaves a straight chain with one-way joints unreached, because the stall nudge tries only one direction
- where: packages/animator/src/rig/solveIk.ts:237 (nudge, with the stall test in sweep)
- scenario: three joints a, b, c, each 10 long, straight along +x, `limits: { b: {min: 0, max: 2.5}, c: {min: 0, max: 2.5} }` (knee-like joints), a free, `target: {x: 25, y: 0}`, tip `{x: 10, y: 0}`. The first sweep turns nothing. `nudge` turns a by +0.5, which puts the target clockwise of every later joint; b and c can only turn counterclockwise, so both stay at 0 and a turns back to 0. The next stall is no nearer, so `sweep` breaks: `distance` 5, `reached` false. The target is reachable by turning a negative and b, c positive, which a -0.5 nudge would find. The mirror-image limits (`max: 0`) reach it. `nudge` returns at the first joint and sign that turn at all, so -NUDGE and the other joints are tried only when a limit blocks the first, and the comment "that pose is as near as the chain comes" is false.
- evidence: read
- severity: medium
- size: function
- cause: a stall is declared final after one nudge of one joint in one direction
- confidence: sure

## solveIk stops at a local minimum for an out-of-reach target under limits, though it promises "as near as it comes"
- where: packages/animator/src/rig/solveIk.ts:255 (sweep, entered after straighten is cut)
- scenario: shoulder at the origin and elbow, links of 10, `limits: { shoulder: {min: -1, max: 1}, elbow: {min: 0, max: 0.5} }`, `target: {x: -100, y: 0}`, pose `{}`. `straighten` ties between the shoulder's two bounds and takes `min` (-1), and the elbow stays at 0. No single joint's turn improves that; the nudge to -0.5 leads straight back. The result has the tip at (10.8, -16.8), distance about 112.1. Shoulder 1 with elbow 0.5 puts the tip at (6.1, 18.4), distance about 107.7. The doc comment and the reference both say CCD "turns the chain as near as it comes".
- evidence: read
- severity: low
- size: function
- cause: coordinate descent from one start, no search from the other limit bounds
- confidence: sure

## autoSkin gives a point on a joint wholly to one bone when the joint's position is not a float32
- where: packages/animator/src/rig/autoSkin.ts:75 (autoSkin)
- scenario: joints at x = 0, 100.1 and 200.2 on one line, and a path point at (100.1, 0). The path stores the point as float32, 100.09999847, while the joint is a double, so the point lies on the parent's bone (distance 0 or about 1e-14) and 1.5e-6 from the child's. `(nearest / distance) ** 4` is then about 0 and the parent gets weight 1. The doc promises that a point where a parent's bone meets a child's is shared evenly, as happens with a joint at 100. Any rotated bind or fractional joint position hits this, and which bone wins depends on the rounding direction, so the point at an elbow follows one side rigidly.
- evidence: read
- severity: medium
- size: line
- cause: exact-zero and ratio test on distances that carry float32 coordinate rounding
- confidence: sure

## autoSkin with `power: Infinity` weighs every point off the bones NaN
- where: packages/animator/src/rig/autoSkin.ts:76 (autoSkin)
- scenario: `autoSkin(path, skeleton, { power: Infinity })`, the limit of "higher keeps the bend closer to the joint", i.e. nearest bone only. For the nearest bone the ratio is 1 and `1 ** Infinity` is NaN in JavaScript, so `total` is NaN and every kept weight of the point is stored as NaN. `skinPath` ignores NaN weights, so those points stay at rest while the rig moves. It should bind each to its nearest bone (shared on a tie).
- evidence: read
- severity: low
- size: line
- cause: `1 ** Infinity` is NaN
- confidence: sure

## closestIkAngle can throw a joint to its limit when every angle is equally near
- where: packages/animator/src/rig/ikAngle.ts:77 (closestIkAngle)
- scenario: a joint with limits, such as `{min: -1, max: 1}`, whose own pivot is exactly at the target (a one-joint chain with the target on its pivot, or a longer chain whose inner pivot lands on it). Every angle leaves the tip equally far, so the joint should keep its rotation. The limit bounds are always candidates, and `distance < best` has no margin, so where `hypot` at a bound rounds one ulp under the current value the joint jumps to that bound for no gain: a visible snap decided by rounding. `cut` in the same function already uses a 1e-12 margin.
- evidence: read
- severity: low
- size: line
- cause: strict comparison of equal errors with no tolerance
- confidence: likely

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

<!-- done: 5 findings, files read: 10 -->
