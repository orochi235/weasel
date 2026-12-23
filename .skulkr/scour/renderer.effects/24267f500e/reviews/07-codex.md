## Zero-feather vignettes still have a visible falloff on large buffers
- where: packages/renderer/src/effects/builtins.ts:121 (vignette)
- scenario: Apply vignette({ amount: 1, feather: 0 }) over an opaque 8192 × 8192 target. The outermost pixel centers have normalized radial distance about 0.999878, inside the artificially widened falloff starting at 0.999756. They receive about half the requested shading, although the documented hard edge leaves every sample below distance 1 unchanged.
- evidence: read
- severity: low
- fix:
- size: line
- cause: minimum feather overrides the shaders' hard-edge branch
- confidence: sure

## A canceled load can close a bitmap a live alias is about to install
- where: packages/renderer/src/images/bitmapHolds.ts:46 (closeUnlessOwned)
- scenario: A custom image loader deduplicates two URL aliases onto the same pending bitmap promise, a sharing pattern the owner counts explicitly support. Request both aliases, then release the first before decoding finishes. When the first request's stale completion runs before the second completion, its temporary owner count falls to zero and closes the bitmap. The second request then installs that closed bitmap as ready and cannot draw the image.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: design
- cause: pending consumers are absent from the ownership decision
- confidence: sure

## A copy effect makes a group's alpha bias stop revealing transparent image texels
- where: packages/renderer/src/effects/effectPrelude.ts:64 (COMPOSITE_FRAG_SRC)
- scenario: Render an image with transparent padding inside a group whose color matrix adds a positive alpha bias. The direct image shader maps the transparent samples inside the image quad and the bias makes them visible. Add a pass that copies the source unchanged and the isolated composite forces those samples back to zero because their incoming alpha is zero. The same bias should still reach covered image samples while the unpainted area outside the quad stays empty.
- evidence: read
- severity: medium
- fix: packages/renderer/src/gpu/webgpu/wgsl/composite.ts, packages/renderer/src/draw/groupEffects.ts
- size: design
- cause: source alpha stands in for geometric coverage
- confidence: sure

## An ordinary custom shader handle typechecks as an effect and can flip its input
- where: packages/renderer/src/effects/types.ts:17 (Effect.program)
- scenario: Register a GLSL texture-copy fragment through registerProgram with the ordinary custom vertex stage, then place the returned handle in a group's effects. The call typechecks and the shader can compile, but the ordinary stage supplies top-down UVs while the GL effect texture needs bottom-up UVs. An asymmetric source such as a square colored red on top and blue on the bottom comes out inverted. The effect slot should require a handle registered with the effect vertex stage.
- evidence: read
- severity: low
- fix: packages/renderer/src/shaders/registerProgram.ts, packages/renderer/src/index.ts
- size: design
- cause: effect and custom program handles share the same type
- confidence: sure

## Files read

packages/renderer/src/effects/EffectTargets.ts
packages/renderer/src/effects/builtins.ts
packages/renderer/src/effects/composite.ts
packages/renderer/src/effects/compositeOp.ts
packages/renderer/src/effects/effectPrelude.ts
packages/renderer/src/effects/types.ts
packages/renderer/src/glyphCorners.ts
packages/renderer/src/glyphOutlineMesh.ts
packages/renderer/src/images/bitmapHolds.ts
packages/renderer/src/images/bitmapNames.ts

<!-- done: 4 findings, files read: 10 -->
