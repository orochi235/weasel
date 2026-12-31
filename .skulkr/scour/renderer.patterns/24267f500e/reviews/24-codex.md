## The tile cache can stay over its limit after the subscriber that kept it full leaves
- where: packages/renderer/src/patterns/resolveSpec.ts:214 (publish)
- scenario: Use the registry subscriber from the existing test that looks up every missing handle in a set larger than 256. It can keep all its tiles through the eviction pass. Then unsubscribe, as that test does, and keep drawing or resolving any subset of those specs. Every request hits the cache and only updates recency, so the surplus bitmaps stay open indefinitely unless another spec is published. The ruling permits overflow while a subscriber asks for the evicted tiles again.
- evidence: read
- severity: medium
- fix: packages/renderer/src/patterns/resolveSpec.test.ts
- size: function
- cause: overflow is reconsidered only on publication
- confidence: sure

## A cross-origin image can produce a tile handle the renderer cannot upload
- where: packages/renderer/src/patterns/rasterizeTile.ts:39 (tryRasterizeTile)
- scenario: Use the documented tile callback to draw an already-decoded cross-origin HTMLImageElement loaded without CORS. The 2D draw taints the OffscreenCanvas. transferToImageBitmap carries that origin-clean flag into the bitmap and can still succeed, so createTilePattern registers it and returns a handle. The first WebGL or WebGPU upload rejects the tainted bitmap. The rasterization contract calls for a null result when the pixels cannot be exported for use as a texture.
- evidence: read
- severity: medium
- fix: packages/renderer/src/patterns/patterns.test.ts
- size: function
- cause: bitmap transfer does not validate origin cleanliness
- confidence: likely

## One tile over the cache limit makes a stable draw order rebuild every tile
- where: packages/renderer/src/patterns/resolveSpec.ts:164 (markUsed)
- scenario: Render 257 distinct built-in tiles in the same order every frame, with the commands holding their handles. The cache ends the frame holding tiles 2 through 257. Reviving tile 1 evicts tile 2 immediately before it is drawn, and this repeats through tile 257. Every tile is rasterized again on every frame, although the documented behavior is to rebuild the overflow. A single extra pattern can therefore turn all texture draws in a patterned scene into repeated raster work.
- evidence: read
- severity: medium
- fix: packages/renderer/src/WeaselRenderer.patternEviction.test.ts
- size: design
- cause: immediate LRU eviction ahead of the next draw
- confidence: sure

## Restoring a WebGL context silently re-enables cuts disabled by the test seam
- where: packages/renderer/src/rendererParts.ts:40 (_setBatchCutsForTests)
- scenario: Set cuts to false on a renderer to exercise the stencil path, then lose and restore its WebGL context and draw the same command again. Restoration constructs a new BatchVariantPrograms with cuts true. The seam stored the setting on the old context's program object, so the second draw can run CPU cuts and defeat a test that needs stencil coverage across restoration.
- evidence: read
- severity: low
- fix: packages/renderer/src/contextResources.ts
- size: function
- cause: renderer setting lives on replaceable context resources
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

<!-- done: 4 findings, files read: 10 -->
