## deviceGrid's documented node-draw recipe `dpr = ctx.pixelScale / view.scale.x` gives the wrong dpr for an x-flipped or anisotropic view
- where: packages/dither/src/gpu/deviceGrid.ts:9 (deviceGrid docstring)
- scenario: `ctx.pixelScale` is `max(|view.scale.x|, |view.scale.y|) * dpr` (packages/core/src/canvas/pixelScale.ts:7, `pixelScaleAt`). A node draw that follows the docstring under a view with `scale = {x: -1, y: 1}` gets `dpr = -dpr_true`. `deviceGrid` then returns `pitch = [+p, -p]` and a negated y origin where it should return `[-p, +p]`: the x flip is undone, a y flip is invented, and dots no longer line up with the drawing. Under an anisotropic view (`scale = {x: 1, y: 2}`, dpr 1), `pixelScale` is 2, so the recipe gives `dpr = 2` and both pitches come out twice their true size. The recipe should divide by the same magnitude `pixelScale` was built from: `ctx.pixelScale / max(|scale.x|, |scale.y|)`. It is correct only when `scale.x` is positive and has the larger magnitude.
- evidence: read (traced `pixelScaleAt` → the docstring formula → the `deviceGrid` arithmetic)
- severity: medium
- fix: packages/dither/src/gpu/deviceGrid.ts
- size: line
- cause: doc recipe assumes pixelScale = scale.x * dpr
- confidence: sure

## Files read
packages/dither/src/diffuse.ts
packages/dither/src/ditherPixels.ts
packages/dither/src/gpu/createProtectTexture.ts
packages/dither/src/gpu/deviceGrid.ts
packages/dither/src/gpu/dither.ts
packages/dither/src/gpu/frag.ts
packages/dither/src/gray.ts
packages/dither/src/index.ts
packages/dither/src/maskToRgba.ts
packages/dither/src/pbt.fixture.ts
packages/dither/src/protectMask.ts
packages/dither/src/protectRects.ts
packages/dither/src/shared.ts
packages/dither/src/testing/grayImage.ts
packages/dither/src/types.ts

<!-- done: 1 findings, files read: 15 -->
