## An on-demand renderer can miss an image pattern's load notification
- where: packages/renderer/src/patterns/resolveImage.ts:40 (sync)
- scenario: Subscribe to image readiness with a callback that directly renders, then draw a retained group whose only fill is an unloaded image pattern. The first texture lookup installs the pattern's own subscriber after the renderer's callback. When the bitmap lands, the renderer runs first and composites the cached blank surface because the texture registry version has not moved. The pattern then registers the bitmap, but this produces no second image-ready notification. The renderer should be able to draw the loaded pattern from its readiness callback.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts, packages/renderer/src/images/imageReady.ts
- size: design
- cause: public readiness emitted before pattern registration
- confidence: sure

## The polygon generator emits explicit moves for its implicit-start case
- where: packages/renderer/src/pbt.fixture.ts:108 (polygonPath)
- scenario: Generate an implicit-start polygon with a nonzero origin, for example origin (40, 60) and points (3, 2), (5, 8). The fixture calls setOrigin before its first lineTo. PathBuilder.reopen inserts an explicit move to (0, 0) in that case, so property tests using this fixture never exercise the implicit command encoding with a stored origin. The case should either exercise that encoding with the correct starting coordinates or be described as an explicit-start case.
- evidence: read
- severity: low
- size: function
- cause: builder canonicalizes the first line when an origin is set
- confidence: sure

## Tile-ready redraws can re-enter the retry pass and republish recovered tiles
- where: packages/renderer/src/patterns/resolveSpec.ts:135 (retryFailedTiles)
- scenario: Two distinct painted tiles fail while their 2D contexts are unavailable and both become eligible to retry. A subscribeTileReady listener renders synchronously when the timer recovers the first tile. The render's retainStampFor starts a nested retry pass, recovers the second tile, and invokes the redraw again. When the outer pass reaches the second id in its snapshot, failedHere is false because the nested pass already removed that failure, so revive publishes the live tile again and advances the texture registry version after the redraw. Each tile should recover once, without nesting redraws inside an in-progress render or invalidating the fresh retained surfaces again.
- evidence: read
- severity: medium
- size: function
- cause: reentrant retry pass with a stale failure snapshot
- confidence: sure

## Files read

packages/renderer/src/patterns/rasterizeTile.ts
packages/renderer/src/patterns/resolveImage.ts
packages/renderer/src/patterns/resolveSpec.ts
packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts
packages/renderer/src/patterns/tileGeometry.ts
packages/renderer/src/pbt.fixture.ts
packages/renderer/src/placedPaintThrough.ts
packages/renderer/src/readPixels.ts
packages/renderer/src/rendererParts.ts
packages/renderer/src/rendererTypes.ts
<!-- done: 3 findings, files read: 10 -->
