# Findings: animator_1

## `toMat3` builds joint matrices as `Float32Array`, losing precision far from the origin
- where: packages/animator/src/rig/resolveSkeleton.ts:20 (toMat3)
- scenario: a skeleton whose root bind sits at `x: 1_000_000.3` (a rig placed in world space on a large document) resolves its root to `1000000.3125` and every child composes onto that rounded matrix, so the rig draws ~0.03 units off, worse further out. geom's own `GlMat3` doc says "Every matrix the kit builds is a `Float64Array`" for exactly this reason; `mat3.multiply` returns Float64 but takes the already-rounded locals. `autoSkin` reads bone positions through the same matrices, so a path point exactly on a bone with non-dyadic coordinates (bone (0,0)→(0.1,0.3), point (0.05,0.15)) measures a nonzero distance and the "a point on a bone follows that bone alone" rule leaks small weights to other bones.
- evidence: read (packages/geom/src/glMat3.ts:17-22, 24-30)
- severity: medium
- fix: packages/animator/src/rig/resolveSkeleton.ts
- size: line
- cause: Float32Array where the kit convention is Float64Array
- confidence: sure

## Color tweens and staggers read the caller's `from`/`to` arrays live, though they copy them for the tween
- where: packages/animator/src/colorHelpers.ts:93 (tweenVertexColors), packages/animator/src/colorHelpers.ts:167 (staggerVertexColors)
- scenario: a caller passes a pooled scratch buffer as `from` (or `to`) and refills it for the next node after the call returns. `tweenColors` hands the tween `opts.from.slice()`, but the interpolator `colorsAt` closes over `opts.from` / the destructured `from`, `to` and reads them every frame, so the running tween's colors follow the buffer's new contents mid-flight instead of the values given at the call. `springVertexColors` copies and is unaffected, so the two helpers answer "is the input captured?" differently.
- evidence: read
- severity: low
- fix: packages/animator/src/colorHelpers.ts
- size: function
- cause: interpolator closes over uncopied input arrays
- confidence: sure

## Files read
packages/animator/src/animatorEvents.ts
packages/animator/src/axisNames.ts
packages/animator/src/colorArrays.ts
packages/animator/src/colorCycle.ts
packages/animator/src/colorHelpers.ts
packages/animator/src/colorInterpolate.ts
packages/animator/src/colorRegistry.ts
packages/animator/src/createHostedAnimator.ts
packages/animator/src/elementTarget.ts
packages/animator/src/index.ts
packages/animator/src/loop.ts
packages/animator/src/observe.ts
packages/animator/src/pbt.fixture.ts
packages/animator/src/react.ts
packages/animator/src/rig/autoSkin.ts
packages/animator/src/rig/mirrorPose.ts
packages/animator/src/rig/resolveSkeleton.ts

<!-- done: 2 findings, files read: 17 -->
