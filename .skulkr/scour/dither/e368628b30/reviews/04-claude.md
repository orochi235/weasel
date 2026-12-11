## A NaN threshold is accepted and silently gives an all-blank mask, on both paths
- where: packages/dither/src/ditherPixels.ts:8 (ditherPixels); packages/dither/src/gpu/dither.ts:72 (dither)
- scenario: a caller passes `threshold: Number(input.value)` from an empty or unparsable field, so `NaN`. `ditherPixels` checks the method, the size, the data length and the protect length, but not the threshold. Every `gray < NaN` is false, so the mask comes back all zeros (nothing inked) with no error. Error diffusion with a NaN threshold also sends `old - 255` error everywhere. The GPU `dither` uploads `u_threshold = NaN` and every pixel draws `blank`. Expected: a RangeError like the ones the other options raise, or a documented fallback.
- evidence: read
- severity: low
- fix: packages/dither/src/shared.ts, packages/dither/src/ditherPixels.ts, packages/dither/src/gpu/dither.ts
- size: line
- cause: threshold option unvalidated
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
