# animator_2 findings

## solveIk's two-joint solve flips the elbow when no pole is given and the target crosses the upper arm's line
- where: packages/animator/src/rig/solveIk.ts:177 (solveIk, `bendSide` without `pole`)
- scenario: The doc says that without `pole` "the chain keeps the bend the input pose has". The side is computed as `cross(target - root, mid - root)`, which is the side of the elbow relative to the root→*target* line, not the side the input pose bends to. Traced example: root at (0,0), elbow (mid pivot) at (1,0), tip at (1,-1). The elbow lies CCW of root→tip, and the forearm turns clockwise. For a target at (0,1.2), `cross((0,1.2),(1,0)) = -1.2` gives `side = -1`, so the elbow lands at `heading - inner`, clockwise of root→target. That flips the bend, so the forearm now turns CCW. Any target on the far side of the upper arm's line from the tip flips it: folding an arm tight toward the shoulder, or a click that jumps the target across. The right input is the current bend's side, e.g. `cross(tip - root, mid - root)` (or the sign of joint 1's rotation).
- evidence: read (traced by hand)
- severity: medium
- size: line
- cause: bend side measured against the target line instead of the input pose's root→tip line
- confidence: likely

## skinPath stores a far-moved shape in Float32 absolute coords when the rest shape sits near the origin
- where: packages/animator/src/rig/skin.ts:83 (skinPath)
- scenario: `skinPath` writes the moved points with `coordsFrom(rest.origin, moved)`, reusing the *rest* shape's origin. For a rest shape near (0,0), `originFor` gave it no origin. If the joints' motions carry it far away (a rig translated to x = 1e6, or a scene far from world 0), the moved points are stored as absolute Float32 values. Neighboring points then snap to a grid of about 0.06 units at 1e6, and the skinned shape jitters and shears. The reverse case does the same: a far rest shape moved back near 0 is measured from the stale far origin. This is the same precision bug that this week's `toSkinPolygon` fix closed for the rect input, left open on the output. The fix: `const origin = originFor(moved)` and `coordsFrom(origin, moved)`, with `origin` set or removed on the result to match.
- evidence: read (`coordsFrom` / `originFor` in packages/geom/src/paths/pathOrigin.ts)
- severity: medium
- size: line
- cause: output reuses input's origin instead of picking one for the moved points
- confidence: sure

## A stagger item whose handle is already gone when the factory returns is counted done before it is counted started
- where: packages/animator/src/stagger.ts:240 (runStagger `fire`: `watchCompletion` before `composite.addChild`)
- scenario: `watchCompletion` "fires at once for an id that has already left". If a factory returns a handle that has already finished or been canceled (it canceled it itself, a cancelKey replaced it, or it settled synchronously), `noteChildDone` runs first: `running` drops to -1 and `outstanding` drops. If that was the last item, `finish()` runs and `addChild` then pushes a dead child onto a finished composite. If the stagger is running backward (`rate() < 0`), `rewound()` sees `running <= 0` and finishes the stagger while other items are still running. Calling `addChild(child)` before `watchCompletion` keeps the counts in order.
- evidence: read
- severity: low
- size: line
- cause: completion watcher installed before the child is counted
- confidence: likely

## setJointWeights lets a NaN weight through its clamp and turns every other joint's weight on that point to NaN
- where: packages/animator/src/rig/weightEdits.ts:25 (setJointWeights)
- scenario: The docs say the weight is "clamped to 0..1", but `Math.min(1, Math.max(0, NaN))` is NaN. With other joints on the point, `next[name][i] *= (1 - NaN) / others` sets each of them to NaN and `own[i] = NaN`. `skinPath` then treats the point as unweighted, which wipes the point's weights in the saved skin. A NaN can come from `brushWeights` given a NaN radius, or from a caller computing a weight as 0/0. Treating `!(raw >= 0)` as 0 fixes it.
- evidence: read
- severity: low
- size: line
- cause: Math.max/min do not clamp NaN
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

<!-- done: 4 findings, files read: 11 -->
