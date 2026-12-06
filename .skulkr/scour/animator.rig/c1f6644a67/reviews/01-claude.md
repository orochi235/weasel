## solveIk's two-joint solve flips the input pose's bend when the target lies off to the side of the current tip
- where: packages/animator/src/rig/solveIk.ts:170 (solveIk, `bendSide`)
- scenario: Without a `pole`, the side is picked as `cross(target − root, elbow − root)`: which side of the new root→target line the current elbow sits on. That is not the bend the pose has (the sign of `cross(elbow − root, tip − elbow)`); the two only agree while the target is near the current tip. Chain root (0,0), elbow (1,0), tip (1,1): a counterclockwise bend. Target (0,−1.2): `cross((0,−1.2),(1,0)) = 1.2 > 0`, so `side = +1` and the elbow goes to heading + inner = (0.80,−0.60). The tip then reaches the target with `cross(elbow, tip − elbow) = −0.96`, a clockwise bend. The arm flips its elbow, where the doc says "Without it the chain keeps the bend the input pose has". It happens on any jump of the target, including the first solve from a rest pose.
- evidence: read (traced the numbers by hand)
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts
- size: line
- cause: bend side taken from elbow position relative to the target line, not from the chain's own bend
- confidence: sure

## A rect skinned far from the origin loses its fraction: toSkinPolygon writes raw float32 coords with no origin
- where: packages/animator/src/rig/skin.ts:40 (toSkinPolygon), packages/animator/src/rig/skin.ts:80 (skinPath)
- scenario: `toSkinPolygon({ kind: 'rect', x: 1_000_000.3, y: 0, width: 10.3, height: 5 })` stores the corners in a `Float32Array` with no `origin`, so x reads back as 1000000.3125 (float32 spacing there is 1/16). The skinned result keeps `rest.origin` (undefined), so `coordsFrom(undefined, moved)` rounds every bent point onto the same 1/16 grid. The `PolygonPath.origin` doc says a path built that far out should be measured from an origin beside it (`polygonPathFrom` / `originFor` already do this). A polygon path with an origin keeps its precision; a rect does not.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/skin.ts
- size: function
- cause: rect converted to polygon without an origin
- confidence: sure

## setJointWeights lets a NaN weight through its clamp and sets every joint on that point to NaN
- where: packages/animator/src/rig/weightEdits.ts:25 (setJointWeights)
- scenario: The doc says new weights are "clamped to 0..1", but `Math.min(1, Math.max(0, NaN))` is NaN. With another joint weighing the point, `next[name][i] *= (1 - NaN) / others` makes every other joint's weight NaN, and `own[i] = NaN`. The point then counts for nothing in `skinPath` and `jointShares`, so it snaps back to rest. `brushWeights` produces this input itself for a `radius` of NaN: `d >= NaN` is false, so every point gets `want = NaN`. The comment beside it says NaN weights are zeroed, but that only covers the other joints.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/weightEdits.ts
- size: line
- cause: NaN passes the min/max clamp
- confidence: sure

## solveIk cannot reach its default tolerance in a skeleton space far from the origin, since every matrix it composes is float32
- where: packages/animator/src/rig/solveIk.ts:110 (solveIk, `resolve` / `tipWorld`)
- scenario: `toMat3` and `mat3.multiply` build `Float32Array` matrices, so a chain whose root bind (or `base`) sits at x ≈ 1e6 has its pivots and tip on a 1/16-unit grid. The default `tolerance` is 0.01, so `distance()` almost never gets below it. Each solve runs all 32 CCD sweeps and reports `reached: false` even when the target is well inside reach. Skeletons are usually local, so this needs a rig authored in world coordinates.
- evidence: read
- severity: low
- fix: packages/animator/src/rig/solveIk.ts (resolve in doubles relative to the root pivot)
- size: function
- cause: float32 matrices in a tolerance-based solve
- confidence: likely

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
