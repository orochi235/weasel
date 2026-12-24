## A hard-edge vignette still fades corner pixels on a large buffer
- where: packages/renderer/src/effects/builtins.ts:121 (vignette)
- scenario: Render an opaque full-frame group into a 5120 × 5120 drawing buffer with vignette({ amount: 1, feather: 0 }). The corner texel center has normalized distance 1 - 1/5120. It is inside the documented hard edge but inside the injected 1/4096 feather, so its color and alpha drop by about 10 percent. Both shader variants already handle the hard edge when the feather reaches zero.
- evidence: read
- severity: low
- fix: packages/renderer/src/effects/builtins.test.ts
- size: line
- cause: forced positive feather
- confidence: sure

## An effect pass inherits another pass's omitted uniforms
- where: packages/renderer/src/effects/types.ts:18 (Effect.uniforms)
- scenario: Register a WebGL effect that samples its source and mixes in a tint according to a float uniform. First draw a group with the effect and no uniforms, so the linked program's zero default leaves the group untinted. Draw a second group using the same program with the tint amount set to 1, then draw the first group again. The first group now renders fully tinted. Its valid, unchanged Effect object omits uniforms, and drawFullscreenQuad only writes entries supplied by the current pass, leaving the preceding pass's program state in place.
- evidence: read
- severity: medium
- fix: packages/renderer/src/draw/effects.ts
- size: design
- cause: omitted uniforms inherit shared program state
- confidence: sure

## Retiring a runtime bitmap leaves its pixels in baked scene tiles
- where: packages/renderer/src/images/bitmapNames.ts:56 (retireBitmapName)
- scenario: Draw a canvas snapshot named by bitmapSrc in a tiled scene layer. Call releaseImage for that name while keeping the scene and tile revision unchanged, then render again. An ordinary image read returns no bitmap and retained groups see the bitmap-name generation change, but the tile host only watches lateContentGeneration, which cannot see the retirement. It keeps compositing the previously baked copy of the image.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts, packages/core/src/canvas/lateContent.ts
- size: function
- cause: retirement invalidation reaches only retained surfaces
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
