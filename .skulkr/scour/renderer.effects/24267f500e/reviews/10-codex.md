## Zero feather still fades pixels inside the vignette edge
- where: packages/renderer/src/effects/builtins.ts:121 (vignette)
- scenario: Draw an opaque 8192 × 8192 frame with amount 1 and feather 0. The corner pixel centers are at normalized distance 1 - 1/8192, halfway into the forced 1/4096 falloff, and are faded to half opacity. A hard edge leaves those interior pixels unchanged.
- evidence: read
- severity: low
- size: line
- cause: positive minimum feather overrides hard-edge input
- confidence: sure

## Collected bitmap names leave retained surfaces valid
- where: packages/renderer/src/images/bitmapNames.ts:16 (forget)
- scenario: Draw a runtime canvas snapshot named by bitmapSrc inside a retained group, then drop the last strong bitmap reference while leaving the draw command and its src in place. After collection and finalization, a fresh draw cannot resolve that name, but the retained draw can keep showing the snapshot because retainStampFor sees the same bitmapNameGeneration. Both paths should stop showing the unavailable bitmap.
- evidence: read
- severity: medium
- size: function
- cause: finalizer deletes the name without invalidating retained pixels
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

<!-- done: 2 findings, files read: 10 -->
