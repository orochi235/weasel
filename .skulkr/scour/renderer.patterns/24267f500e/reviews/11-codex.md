## Drawing a swatch replaces the caller's current canvas path
- where: packages/renderer/src/patterns/tileGeometry.ts:186 (drawTileShapes)
- scenario: A picker using the exported helper starts a rounded swatch border path, draws a dots swatch, then strokes the border. The helper's beginPath calls discard the border, and the final restore leaves the last dot as the current path. The stroke draws the dot instead of the border.
- evidence: read
- severity: low
- size: function
- cause: canvas save and restore exclude the current path
- confidence: sure

## Equivalent clamped tile sizes occupy separate bitmap cache entries
- where: packages/renderer/src/patterns/resolveSpec.ts:50 (specId)
- scenario: Drag a hatch's size control from 2048 to 2100 in one-unit steps. Every step draws the same 2048-square tile, but each raw size creates another cache entry and rasterizes another bitmap. This retains dozens of identical large pixel buffers and evicts unrelated tiles. The cache should reuse the texture when the effective tile size and all other drawing fields agree.
- evidence: read
- severity: medium
- size: function
- cause: cache key uses size before raster normalization
- confidence: sure

## The offscreen canvas fake leaves drawing styles changed after restore
- where: packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts:37 (makeOffCtx)
- scenario: A pattern test sets fillStyle to red before drawing a blue dots tile with drawTileShapes, then draws a swatch background using the restored state. The real context restores red. The fake records restore but leaves fillStyle blue, so tests of drawing-state preservation see the wrong state.
- evidence: read
- severity: low
- size: function
- cause: save and restore record calls without saving drawing state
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
