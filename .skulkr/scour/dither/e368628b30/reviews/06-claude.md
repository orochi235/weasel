## deviceGrid's recipe for a node's draw, `dpr = ctx.pixelScale / view.scale.x`, gives the wrong dpr on an anisotropic or x-flipped view
- where: packages/dither/src/gpu/deviceGrid.ts:9 (deviceGrid doc comment)
- scenario: `pixelScale` is `max(|scale.x|, |scale.y|) * dpr` (packages/core/src/canvas/pixelScale.ts:7). On a view with scale (1, 2) at dpr 2, pixelScale = 4 and the recipe gives dpr 4, so `deviceGrid` doubles both pitches and the origin: dots come out twice the size and misplaced. On a view with scale.x = -1 (flipped x), the recipe gives a negative dpr, so the x pitch comes out positive (losing the flip the doc promises becomes a negative pitch) and the y pitch's sign is inverted. Should divide by `max(|scale.x|, |scale.y|)` (or the doc should name the real dpr source).
- evidence: read
- severity: medium
- fix: packages/dither/src/gpu/deviceGrid.ts
- size: line
- cause: recipe divides by signed scale.x, pixelScale uses max |scale|
- confidence: sure

## A non-finite `threshold` silently turns the whole image blank instead of throwing
- where: packages/dither/src/ditherPixels.ts:8 (ditherPixels); packages/dither/src/gpu/dither.ts:71 (dither)
- scenario: `ditherPixels(img, { threshold: NaN })` (e.g. from a cleared numeric input parsed with `Number('')`→0 is fine, but `parseFloat('')` → NaN): every `gray < NaN` is false, so every method returns an all-blank mask; error diffusion likewise compares against NaN. The method and image size are validated with RangeErrors, the threshold is not, so a bad option yields a silently empty print. Same for the GPU `u_threshold`.
- evidence: read
- severity: low
- fix: packages/dither/src/ditherPixels.ts, packages/dither/src/gpu/dither.ts, packages/dither/src/shared.ts
- size: line
- cause: threshold unvalidated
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

<!-- done: 2 findings, files read: 15 -->
