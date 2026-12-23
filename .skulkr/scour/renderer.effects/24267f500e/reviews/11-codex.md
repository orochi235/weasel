## Releasing a collected bitmap name can leave its pixels in retained surfaces
- where: packages/renderer/src/images/bitmapNames.ts:16 (FinalizationRegistry callback)
- scenario: Fill a path in a retained group with an image pattern whose src comes from bitmapSrc. The pattern command holds a texture id and resolveImage looks up the bitmap weakly. Drop the maker's strong reference and let the finalizer run before calling releaseImage with the saved src. The finalizer deletes the entry without advancing the generation. The subsequent explicit release finds no entry and does not advance it either, so the retained surface can still show the old pattern while a fresh draw cannot resolve it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/bitmapNames.ts
- size: line
- cause: finalizer bypasses generation invalidation
- confidence: sure

## Zero feather produces a gradient in a large vignette
- where: packages/renderer/src/effects/builtins.ts:121 (vignette)
- scenario: Render vignette({ amount: 1, feather: 0 }) over an opaque 8192-pixel square. The corner texel center has normalized radius 1 - 1/8192, inside the promised hard edge at radius 1. The wrapper sends 1/4096, placing that sample halfway through the smooth falloff and cutting its alpha to about 0.5.
- evidence: read
- severity: low
- fix: packages/renderer/src/effects/builtins.ts, packages/renderer/src/effects/builtins.test.ts
- size: line
- cause: minimum feather bypasses the shader's hard-edge branch
- confidence: sure

## Effect.program accepts shader handles with incompatible vertex stages
- where: packages/renderer/src/effects/types.ts:17 (Effect)
- scenario: Register a GLSL pass-through sampler with registerProgram and its default custom-shader vertex stage, then put the returned handle in a group's effects. This typechecks, although the custom vertex stage supplies top-down UVs and the effect reads a bottom-up offscreen texture. The API documents the resulting upside-down sample and provides registerEffect, but its return type cannot distinguish the compatible handle from the incompatible one.
- evidence: read
- severity: low
- fix: packages/renderer/src/effects/types.ts, packages/renderer/src/index.ts
- size: design
- cause: effects and custom shaders share an undifferentiated handle type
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

<!-- done: 3 findings, files read: 10 -->
