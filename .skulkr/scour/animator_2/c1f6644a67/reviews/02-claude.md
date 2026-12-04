## Skinning a rect, or a polygon with no origin, far from the world origin loses precision in Float32 coords
- where: packages/animator/src/rig/skin.ts:40 (toSkinPolygon), packages/animator/src/rig/skin.ts:80 (skinPath)
- scenario: a `RectPath` at x = 1e6 is skinned. `toSkinPolygon` writes its absolute corners straight into a `Float32Array` with no `origin` (at 1e6 a float32 step is 0.0625), so the rest corners are already rounded before any joint moves them. `skinPath` then returns `coordsFrom(rest.origin, moved)` with `rest.origin` undefined, so the bent shape is also stored as absolute Float32, and a small bend shows as 1/16-unit jitter. The same thing happens to any originless polygon. It should build through `polygonPathFrom` / `originFor`, so coords are measured from a nearby origin, as the rest of geom does.
- evidence: read (pathOrigin.ts `coordsFrom`, `worldCoords`; PolygonPath's `origin` is optional)
- severity: medium
- fix: packages/animator/src/rig/skin.ts
- size: function
- cause: absolute coords in Float32 with no origin
- confidence: sure

## solveIk does its math in Float32 matrices, so a chain far from the origin can't reach its tolerance
- where: packages/animator/src/rig/solveIk.ts:108 (solveIk: resolve / pivot / tipWorld / aim)
- scenario: a skeleton whose root rests at (1e6, 0) has a reachable target. `resolve` builds each world through `toMat3`, which allocates `Float32Array(9)` (resolveSkeleton.ts:21), and `mat3.multiply`. The pivot and tip positions read back from those matrices are quantized to about 0.06, which is larger than the 0.01 default `tolerance`. So the two-joint analytic answer fails its `distance() <= tolerance` check, CCD spends all 32 sweeps, and the result comes back `reached: false` even though the target is in reach. The solver should work in float64, or relative to the root pivot.
- evidence: read (toMat3 allocates Float32Array; solveIk computes everything in world space through those matrices)
- severity: medium
- fix: packages/animator/src/rig/solveIk.ts, packages/animator/src/rig/resolveSkeleton.ts
- size: function
- cause: float32 world matrices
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

<!-- done: 2 findings, files read: 11 -->
