## solveIk's two-joint solve flips the chain's bend when no pole is given and the target lies past the elbow's direction
- where: packages/animator/src/rig/solveIk.ts:177 (solveIk, `bendSide`)
- scenario: two-joint arm, root (0,0), elbow (1,1), tip (2,0), so the elbow turns clockwise toward the tip. Target (0.5, 1.5), no `pole`. `cross(dx, dy, mx - rx, my - ry)` = 0.5·1 − 1.5·1 = −1, so `side = -1` and the elbow goes to heading − inner, about (1.36, 0.38). The turn at the elbow is now counterclockwise, cross((1.36,0.38),(−0.86,1.12)) ≈ +1.85, so the arm snaps to the mirror bend. The doc says "Without it the chain keeps the bend the input pose has." The bend side should come from the input's own root→tip line, `cross(tx - rx, ty - ry, mx - rx, my - ry)`, not from the root→target line. Any target that sweeps across the elbow's direction (dragging a hand up past the elbow) flips the limb.
- evidence: read (computed by hand)
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts
- size: line
- cause: bend side measured against target direction, not the input chain
- confidence: sure

## A stagger's due items all start at the frame they're noticed, losing their offsets within a frame
- where: packages/animator/src/stagger.ts:117 (CompositeHandle.fireDue)
- scenario: `stagger(items, 10)` at 60 fps, or after a 200 ms hitch: every item whose `at <= virtualNow` fires in the same `afterTicks` callback and starts at that moment. Items due at 10, 20 and 30 ms all start together at about 16.7 ms, and after a hitch a whole run of items starts in lockstep. The ordering sort is kept, but the spacing the delay schedule asks for is gone. Small per-item delays, which are common (`delay` 10–20 ms), become frame-quantized. Each item's overshoot (`virtualNow - p.at`) is not carried into the child's start.
- evidence: read
- severity: medium
- fix: packages/animator/src/stagger.ts (and whatever lets a started child be advanced by an elapsed offset)
- size: function
- cause: delay overshoot dropped at fire time
- confidence: likely

## A stagger's time scale overwrites the time scale each item's own handle was given
- where: packages/animator/src/stagger.ts:107 (CompositeHandle.addChild), :156 (applyTimeScale)
- scenario: a factory returns `animator.tween(...)` after calling `.setTimeScale(2)` on it, then the stagger runs at `setTimeScale(0.5)`. `addChild` calls `h.setTimeScale(0.5)` and the child's own 2 is lost, so it runs at 0.5 instead of 1. Any later `composite.setTimeScale(s)` resets every child to `s`. The composite's scale should multiply with the child's own, not replace it. Resume has the same shape: `applyResume` resumes a child the factory or the caller had paused.
- evidence: read
- severity: low
- size: function
- cause: composite rate assigned to children, not composed
- confidence: likely

## A child that has already ended when its factory returns is counted done before it is added, leaving it in `children` after the stagger finishes
- where: packages/animator/src/stagger.ts:241 (runStagger `fire`)
- scenario: the factory for the last item returns a handle that has already left the table, such as a tween of `ms: 0` that settles at once or a nested empty stagger. `watchCompletion` "fires at once for an id that has already left", so `noteChildDone` runs first: `running` drops to −1 and `outstanding` to 0, and `finish()` runs. Then `addChild` pushes the dead handle and raises `running` back up, and on a paused or scaled composite it calls `pause()` / `setTimeScale()` on a dead handle. For a middle item with the composite playing backward (`rate() < 0`), `rewound()` sees `running <= 0` and finishes the stagger while later children are still running. `addChild` should run before `watchCompletion` is subscribed.
- evidence: read
- severity: low
- size: line
- cause: completion watched before the child is registered
- confidence: likely

## skinPath and toSkinPolygon store a rect's skinned coordinates in Float32 with no origin, losing precision far from the origin
- where: packages/animator/src/rig/skin.ts:41 (toSkinPolygon), :81 (skinPath)
- scenario: a rect at x = 1e6 is converted to `new Float32Array([x, y, …])` with no `origin`, so corners snap to 1/16-unit steps. `skinPath` then writes `coordsFrom(rest.origin, moved)` with `origin` undefined, so the bent shape is also stored as absolute Float32 world values. The geom package's `origin` mechanism exists for exactly this case, but it is never used: `polygonPathFrom` / `originFor` would pick one. Polygon input with an origin keeps it, so only the rect path loses precision.
- evidence: read
- severity: low
- size: function
- cause: rect converted without an origin
- confidence: sure

## motionsFromRest builds each motion from Float32 matrices, so a skeleton far from the origin jitters even at rest
- where: packages/animator/src/rig/skin.ts:26 (motionsFromRest)
- scenario: a skeleton whose root is bound at x = 1e6. `resolveSkeleton` and `toMat3` give `Float32Array` matrices, and `mat3.multiply(w, invert(r))` cancels two ~1e6 translations in single precision. At the bind pose, a motion that should be exactly identity carries a translation error near ulp(1e6) ≈ 0.06, so a skinned path moves when nothing has moved. The error grows with the distance from the origin.
- evidence: read (GlMat3 being Float32 is from `toMat3` in resolveSkeleton.ts; the type mat3.multiply returns is inferred)
- severity: low
- size: function
- cause: single-precision world matrices subtracted
- confidence: likely

## The 'remove' brush does nothing to a point weighted only by the brushed joint, then drops it to unweighted at d = 0
- where: packages/animator/src/rig/weightEdits.ts:73 (brushWeights) with :37 (setJointWeights)
- scenario: a point weighted only by `arm` has share 1. A remove stroke gives `want = d / radius`, say 0.3, and `setJointWeights` turns any `w > 0` on a point no other joint weighs back into 1, so the stroke has no effect anywhere but the exact center. There `w = 0` makes the point weigh nothing, so it stops following every joint. The brush either does nothing or cuts the point loose, with no falloff in between, which is what a user brushing a single-bone region meets first.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/weightEdits.ts
- size: function
- cause: sole-joint points renormalized to 1
- confidence: sure

## setJointWeights spreads a NaN weight into every other joint on that point
- where: packages/animator/src/rig/weightEdits.ts:23 (setJointWeights)
- scenario: `weights` maps index 0 to `NaN`. `Math.min(1, Math.max(0, NaN))` is NaN, so with other joints present each one is scaled by `(1 - NaN) / others` and becomes NaN, and the joint itself is set to NaN. The neighbouring loop zeroes a NaN skin weight on purpose, but a NaN input weight corrupts the whole point instead of being treated as 0.
- evidence: read
- severity: low
- size: line
- cause: clamp passes NaN through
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
