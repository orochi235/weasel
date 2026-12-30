## An unrelated renderer can evict failures still on screen
- where: packages/renderer/src/images/failedImages.ts:37 (addFailure)
- scenario: A static canvas paints a broken image and stops rendering, while another canvas continues animating and encounters hundreds of distinct broken sources. The failure for the static canvas becomes eligible for eviction after two frames on the animated canvas, even though the static canvas never replaced the frame showing that failure. Its next repaint starts another load instead of preserving the error.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLImageCache.ts
- size: design
- cause: failure age uses the fastest renderer's frame count without tracking which renderer read the source
- confidence: sure

## Failures stay above the cache target after the last broken scene is gone
- where: packages/renderer/src/images/failedImages.ts:31 (addFailure)
- scenario: A large scene loads thousands of unavailable images while repainting and keeps their failures as intended. Close that scene and continue working with images that load successfully. The abandoned failures and their source strings remain in both maps for the rest of the session unless another load fails or the old sources are explicitly released. The successful loads never trigger a trim even after the old failures age out.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: function
- cause: failure aging is checked only when adding another failure
- confidence: sure

## Discovering a closed runtime bitmap loses the handle needed to free its texture
- where: packages/renderer/src/images/bitmapNames.ts:65 (namedBitmap)
- scenario: Draw a runtime bitmap named by bitmapSrc, close it, and let a frame discover the closure while the caller still holds the bitmap. Name retirement removes the reference without releasing the GPU texture. A subsequent releaseImage using the saved source string can no longer find the bitmap to free the texture. It survives until the bitmap is collected or the renderer is disposed.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: automatic name retirement omits texture release for a live closed bitmap
- confidence: sure

## An oversized SVG loader answer can lead to installing a raster the renderer cannot upload
- where: packages/renderer/src/images/vectorRaster.ts:149 (missedTarget)
- scenario: A renderer has a 1024-pixel texture limit. A custom SVG loader initially provides a 256-square raster, answers a 1024-square request with its available 2048-square preview, and can provide that preview again when asked for its exact size. The cache initially rejects the oversized answer, then its missed-size fallback asks for 2048 square. The exact-answer path accepts that raster and closes the usable 256-square bitmap. Subsequent reads at 1024 find the previous miss and never replace the unusable raster.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missed-size fallback bypasses the current size cap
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

<!-- done: 4 findings, files read: 12 -->
