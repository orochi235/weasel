## A stalled IK sweep only ever nudges the first joint one way, so a straight chain with one-way limits never folds
- where: packages/animator/src/rig/solveIk.ts:254 (nudge), with the stall test at :283 (sweep)
- scenario: a finger, leg or tail bound straight along +x: joints a, b, c, each 10 long, tip {10,0}, limits b and c `{min: 0, max: 2.5}` (hinges), pose `{}`, target (25,0). Every joint already aims true, so the sweep stalls at distance 5 and `nudge` turns `a` by +0.5. From there c would need about -1.41 and b about -0.79, which their limits refuse (0 is their nearest bound), so both stay at 0 and `a` turns back. The second stall is no nearer than the first and the loop breaks: `reached: false`, distance 5. The target is reachable; turning `a` by -0.5 asks c for +1.41, which its limit allows. `-NUDGE` is tried only when a limit stops `+NUDGE`, never after `+NUDGE` led back to the same stall, and no other joint is tried. Mirroring the limits to `{min: -2.5, max: 0}` makes the same chain solve. A two-joint chain has it too when limits refuse both analytic bends: shoulder free, elbow `{min: 0, max: 0.5}`, links 10, straight, target (14,0) ends straight at distance 6, though elbow 0.5 gives about 5.38.
- evidence: read
- severity: high
- size: function
- cause: stall recovery tries a single direction of a single joint
- confidence: sure

## `pole` is silently dropped, and the straight-line answer skipped, for a two-joint chain whose own joints are scaled unevenly
- where: packages/animator/src/rig/solveIk.ts:321 (solveIk), with `similar` at :165
- scenario: arm with 10-unit links, the elbow (last chain joint) posed or bound with `scaleX: 1.2, scaleY: 1` (squash and stretch), target (14,0), pole (7,-10), input pose shoulder -0.3 / elbow +0.6. `worlds.every(isSimilarity)` is false because of the elbow's own matrix, so only `sweep` runs. It never reads `pole`, and the elbow ends on the input pose's side, opposite the pole. From a straight input pose the +0.5 nudge picks the side whatever the pole says. Without the scale the pole is obeyed, so the elbow flips as the stretch starts. A joint is translate * rotate * scale, so the last joint's own scale is applied before its rotation and cannot change a link length as the chain turns: the triangle and the reach test still hold, and only the base and the joints before the last matter. A target out of reach likewise gets up to 32 CCD sweeps rather than the exact straight chain. Where an earlier frame really is uneven, `pole` is still an accepted option that does nothing, and its option doc does not say so.
- evidence: read
- severity: medium
- size: function
- cause: similarity test includes the last joint's own scale; CCD path ignores `pole`
- confidence: sure

## `autoSkin` gives a point at a joint wholly to one bone when the joint's position is not exact in float32
- where: packages/animator/src/rig/autoSkin.ts:76 (autoSkin)
- scenario: shoulder at 0, elbow at x = 100.1, wrist 100 further, and a path point drawn on the elbow at (100.1, 0). Path coords are float32, so the point is at 100.09999847. Its distance to the shoulder's bone is exactly 0 and to the elbow's bone about 1.5e-6, so `nearest === 0` gives shoulder 1 and elbow 0. With the elbow at 100.25 the same drawing gives 0.5 / 0.5, as the doc promises for a point where a parent's bone meets a child's. Rotated binds do it too: cos/sin rounding leaves distances around 1e-14, and `(nearest / distance) ** 4` turns that noise into an arbitrary split. A limb's centre-line stroke then bends differently by rounding alone.
- evidence: read
- severity: medium
- size: function
- cause: exact-zero distance test with no tolerance scaled to the coordinates
- confidence: sure

## `skinPath` leaves corner radii at their bind size when the joints scale the path
- where: packages/animator/src/rig/skin.ts:107 (rebaseSkin, from skinPath)
- scenario: a polygon path with `corners` of radius 10, weighed wholly to one joint, posed `{ scaleX: 2, scaleY: 2 }`. The anchors move out to twice the size but `corners` is spread through unchanged, so the shape draws with radius 10 corners rather than 20, and an uneven scale draws round corners rather than stretched ones. Carrying the same path by the same matrix through geom's `transformPath` handles its corners, so a rigid scale of one path is answered two ways. `skinPath` says each point goes where the joints' motions would carry it. A bake writes the wrong radii into `data.path`.
- evidence: read
- severity: medium
- size: function
- cause: corner specs copied, not carried by the motion
- confidence: likely

## `skinPath` adds a point to a path that opens without an `M`, so its skin no longer lines up after a bake
- where: packages/animator/src/rig/skin.ts:115 (rebaseSkin)
- scenario: a path whose first command draws (`L` or `C`, starting at its origin), moved far enough that the result needs another origin. The result gains a leading `M` and coordinate pair, so its point `i + 1` is the skin's point `i`. `Rig.bake` stores that path as `data.path` beside the unshifted `data.skin`; the next bind weighs the new start with the first point's weights and every later point with its neighbour's. The same path moved a short way keeps its point count, so whether the skin still fits depends on the distance.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/skin.ts, packages/core/src/animation/rig/bindRig.ts
- size: design
- cause: point count changed without remapping the skin
- confidence: likely

## `autoSkin` with `power: Infinity` answers NaN weights
- where: packages/animator/src/rig/autoSkin.ts:77 (autoSkin)
- scenario: `autoSkin(path, skeleton, { power: Infinity })`, the limit of "higher keeps the bend closer to the joint", meaning nearest bone only. For the nearest bone the ratio is 1 and `1 ** Infinity` is NaN in JavaScript, so `total` and the stored weights are NaN for every point not exactly on a bone. `skinPath` counts NaN as no weight, so those points stay at rest while the rig moves, instead of following their nearest bone.
- evidence: read
- severity: low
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
