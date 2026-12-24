## Image pattern draws acquire a new readiness subscription every time
- where: packages/renderer/src/patterns/resolveImage.ts:37 (sync)
- scenario: Render one loaded image pattern over successive frames. Each texture lookup calls the owner's touched hook, which calls subscribeImageReady again and discards its unsubscribe. The emitter deduplicates delivery but increments the same listener's subscription count each time, so the subscription count grows with frames and cannot be balanced by releasing the image. One subscription per live cache emitter would deliver the same updates.
- evidence: read
- severity: low
- fix: packages/renderer/src/patterns/resolveImage.ts, packages/renderer/src/images/imageCache.ts
- size: function
- cause: repeated reference-counted subscription
- confidence: sure

## Drawing a tile destroys the caller's unfinished canvas path
- where: packages/renderer/src/patterns/tileGeometry.ts:197 (drawTileShapes)
- scenario: A canvas swatch painter builds a border path, draws a hatch or dots tile with drawTileShapes, then calls stroke to finish the border. The tile's beginPath clears the border, and the final stroke sees the last tile primitive. Canvas save and restore preserve styles but leave the current path as the tile last set it. The caller's border should still be available after drawing the swatch.
- evidence: read
- severity: medium
- size: function
- cause: tile primitives use the caller's current path
- confidence: sure

## The fake canvas leaks tile drawing styles across restore
- where: packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts:37 (makeOffCtx)
- scenario: Set a context's strokeStyle and lineWidth, call drawTileShapes with a hatch tile, then inspect those styles for a second drawing operation. The fake records save and restore but leaves the hatch style and width installed. A real 2D context restores the previous styles, so the fake cannot verify that drawing a tile preserves the caller's style state.
- evidence: read
- severity: low
- size: function
- cause: save and restore only record calls
- confidence: sure

## Files read

packages/renderer/src/patterns/rasterizeTile.ts
packages/renderer/src/patterns/resolveImage.ts
packages/renderer/src/patterns/resolveSpec.ts
packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
packages/renderer/src/patterns/tileGeometry.ts
packages/renderer/src/pbt.fixture.ts
packages/renderer/src/readPixels.ts
packages/renderer/src/rendererParts.ts
packages/renderer/src/rendererTypes.ts

<!-- done: 3 findings, files read: 9 -->
