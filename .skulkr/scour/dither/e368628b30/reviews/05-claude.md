## deviceGrid's documented node-draw dpr (`ctx.pixelScale / view.scale.x`) gives wrong pitch signs on a flipped-x view and wrong pitch on an anisotropic view
- where: packages/dither/src/gpu/deviceGrid.ts:10 (deviceGrid doc comment)
- scenario: `ctx.pixelScale` is `max(|scale.x|, |scale.y|) * dpr` (packages/core/src/canvas/pixelScale.ts:7), always positive. On a view with `scale = {x: -2, y: 2}` at device dpr 1, the recipe gives `dpr = 2 / -2 = -1`. deviceGrid then returns `pitch = [grid.pitch * 2, grid.pitch * -2]`. The x pitch is positive although x is flipped, and the y pitch is negative although y is not. The `origin` signs flip the same way, so every dot index, Bayer cell and protect lookup is mirrored on both axes. The function's own doc promises "a flipped axis gives a negative pitch". On a view with `scale = {x: 1, y: 3}`, the recipe gives `dpr = 3` instead of 1, so the pitch and origin come out 3× too large on both axes. Expected: the recipe should recover the device dpr, i.e. `ctx.pixelScale / max(|view.scale.x|, |view.scale.y|)`.
- evidence: read
- severity: medium
- fix: packages/dither/src/gpu/deviceGrid.ts
- size: line
- cause: recipe divides by a signed, single-axis scale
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
