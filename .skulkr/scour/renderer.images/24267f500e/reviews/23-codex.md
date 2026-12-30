## An oversized SVG loader answer can become the next request and replace a usable raster
- where: packages/renderer/src/images/vectorRaster.ts:149 (missedTarget)
- scenario: On a renderer capped at 4096, a custom loader first provides a 2048×2048 SVG raster. It answers a 4096×4096 request with its next available pre-rendered level, 8192×8192. The cache correctly rejects that answer but remembers its scale. The next draw at 4096 asks for 8192 without applying the cap. If the loader answers with that same level, landVectorRaster treats the answer as exact and installs an unuploadable bitmap over the usable one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: cached alternate scale bypasses raster limits
- confidence: sure

## A static live renderer can keep an unlimited history of unrelated failed requests
- where: packages/renderer/src/images/failedImages.ts:37 (addFailure)
- scenario: Leave a renderer alive on a static canvas and use getImageBitmap to prefetch a succession of distinct unavailable images outside that renderer. Its frame count never advances, so framesBegunSince reports zero for each failure. The eviction loop always stops at the oldest failure, keeping every URL and error entry even though nothing has read those sources again.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: live frame counts replace read progress even for failures unrelated to rendering
- confidence: sure

## Reaping a closed runtime bitmap name loses the handle needed to free its GPU texture
- where: packages/renderer/src/images/bitmapNames.ts:65 (namedBitmap)
- scenario: Draw a runtime bitmap named by bitmapSrc, close it while its maker still holds a reference, and render once before calling releaseImage(name). The frame sweep retires the name and discards the still-reachable bitmap without freeing its textures. releaseImage(name) then has no bitmap to pass to releaseImageSource, so the GPU copy stays allocated until collection or renderer disposal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: automatic retirement discards a closed bitmap without releasing its textures
- confidence: sure

## Releasing a failed image leaves its cached tile stuck on the error placeholder
- where: packages/renderer/src/images/imageCache.ts:323 (releaseImage)
- scenario: A tiled layer bakes a failed image's red placeholder. After the URL becomes available again, releaseImage(src) clears the error and the caller requests a frame with the same scene and view. The release neither advances the tile's image generation nor sends an image-ready notice. The existing tile can be reused without calling getImageBitmap, so the intended reload never starts.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: release invalidates retained pixels only for entries with a bitmap or a pending load
- confidence: sure

## A differently shaped SVG raster can bypass the check for an oversized answer
- where: packages/renderer/src/images/vectorRaster.ts:99 (landVectorRaster)
- scenario: A custom SVG loader pads rasters to an atlas size. For a 2048×2048 request it returns 8192×2048, while the renderer's texture side limit is 4096 and the previous square raster fits. fitOf returns the requested scale because the shorter dimension matches. The exact-answer path bypasses servesBetter and installs the bitmap the renderer cannot upload.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equal minimum scale is mistaken for equal requested dimensions
- confidence: sure

## The first tiled frame after a runtime bitmap closes can paint its old pixels
- where: packages/renderer/src/images/bitmapNames.ts:21 (bitmapNameGeneration)
- scenario: Bake a tile containing a bitmapSrc image, close the bitmap while retaining its JavaScript object, then request one repaint with the same view and scene. The tile host checks bitmapNameGeneration while assembling commands, so it reuses the old tile. The renderer's later retainStampFor sweep finds the closed bitmap and advances the generation after the tile draw has already been chosen. That frame paints the old image, and the sweep requests no follow-up frame.
- evidence: read
- severity: medium
- fix: packages/core/src/canvas/tileHosts.ts
- size: function
- cause: tile generation is read before closed runtime names are swept
- confidence: sure

## Failure eviction can discard a bitmap adopted during an earlier eviction's notification
- where: packages/renderer/src/images/imageCache.ts:151 (startLoad)
- scenario: More than 256 failed sources have accumulated while they were in use. After they stop being read, another failure selects several stale sources for removal. The first was used by a pattern, so forget invalidates texture consumers synchronously. A subscriber adopts an already available bitmap for a second selected source whose name came from another realm. The loop then forgets that source by name and closes its newly adopted bitmap, although the entry selected for eviction was an error.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/failedImages.ts
- size: function
- cause: batched failure eviction removes by source without checking entry identity after notification
- confidence: sure

## Files read

packages/renderer/src/images/bitmapHolds.ts
packages/renderer/src/images/bitmapNames.ts
packages/renderer/src/images/deferredCloses.ts
packages/renderer/src/images/failedImages.ts
packages/renderer/src/images/imageBudget.ts
packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/images/imageReady.ts
packages/renderer/src/images/imageTypes.ts
packages/renderer/src/images/openImage.ts
packages/renderer/src/images/vectorRaster.ts

<!-- done: 7 findings, files read: 12 -->
