## `deviceGrid`'s documented node-draw `dpr` (`ctx.pixelScale / view.scale.x`) gives the wrong grid for a flipped-x or unevenly scaled view
- where: packages/dither/src/gpu/deviceGrid.ts:10 (deviceGrid doc comment)
- scenario: core's `pixelScaleAt` (packages/core/src/canvas/pixelScale.ts:7) is `max(|scale.x|, |scale.y|) * dpr`. Following the doc in a node's draw: (a) a view with `scale.x = -2, scale.y = 2` at DPR 2 gives pixelScale 4, so `dpr = 4 / -2 = -2`. `sx = -2 * -2 = +4` and `sy = 2 * -2 = -4`, which flips both pitch signs: the x flip is lost and y is flipped when it shouldn't be, so every dot index, and with it every protect lookup and Bayer cell, is mirrored. (b) A chart view with `scale = {x: 1, y: 3}` at DPR 2 gives pixelScale 6, so `dpr = 6`, three times the true device ratio, and the pitch and origin come out 3× too large. The doc should point at the real density, `ctx.pixelScale / max(|view.scale.x|, |view.scale.y|)`, or `deviceGrid` should take the paint ctx.
- evidence: read (deviceGrid.ts; core/src/canvas/pixelScale.ts)
- severity: medium
- fix: packages/dither/src/gpu/deviceGrid.ts (doc, or the signature to take pixelScale directly)
- size: line
- cause: doc divides a max-of-abs scale by a signed single axis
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
