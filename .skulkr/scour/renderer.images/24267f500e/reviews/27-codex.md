## A mismatched SVG raster can lead the cache to request and install an oversized bitmap
- where: packages/renderer/src/images/vectorRaster.ts:149 (missedTarget)
- scenario: With a 4096 texture side limit, a custom SVG loader supplies a usable 100×100 initial bitmap and answers a 400×400 growth request with a 5000×5000 bitmap. The oversized answer loses to the current bitmap but records a scale of 50. The next 400×400 draw asks the loader for 5000×5000, outside the cap, and an exact answer to that request bypasses the cap comparison in landVectorRaster and replaces the usable bitmap.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback request bypasses raster caps
- confidence: sure

## Failed images can stay above the cache target after the last failure
- where: packages/renderer/src/images/failedImages.ts:31 (addFailure)
- scenario: Open a scene with hundreds of unavailable image URLs and let them all fail within one renderer frame. They are protected as recent during every failure-triggered sweep. Remove the scene's images and render several more frames. The cache still holds all of those failed source strings and status entries indefinitely unless another image happens to fail or the caller explicitly releases each source.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: design
- cause: age-based pruning only runs on new failures
- confidence: sure

## Releasing a runtime name can remove budget protection from another source using its bitmap
- where: packages/renderer/src/images/imageCache.ts:330 (forget)
- scenario: A bitmap made at runtime is both named with bitmapSrc and returned by a custom loader for a second source, a sharing arrangement the images README documents. A still renderer last drew the second source. Releasing the runtime name calls releaseImageSource, which erases the bitmap's latest-frame record even though the second source still owns it. After its read ages past the previous budget pass, a landing under memory pressure can evict the second source while it is still on screen. The second source should keep the same latest-frame budget protection as other loaded images.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLImageCache.ts
- size: function
- cause: releasing the name erases shared draw history
- confidence: sure

## A renderer that opens during re-rasterization can receive a bitmap too large to upload
- where: packages/renderer/src/images/vectorRaster.ts:94 (landVectorRaster)
- scenario: An SVG currently has a 1024×1024 raster and starts an upgrade to 4096×4096. Before the upgrade resolves, another renderer with a 2048 texture limit opens. The exact 4096×4096 answer still replaces the usable raster because the exact-answer path never rechecks current limits. The smaller renderer can draw a missing image until a corrective raster finishes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: exact answers skip the current cap check
- confidence: sure

## A previously declined SVG size can prevent recovery when texture limits fall
- where: packages/renderer/src/images/vectorRaster.ts:155 (rasterTarget)
- scenario: Under an 8192 texture limit a custom loader supplies an 8192×1024 SVG raster. A thumbnail asks for 2048×256 and receives 1024×128. The cache records the mismatch and keeps the original because it covers the request. Now attach a renderer limited to 2048 and keep drawing the thumbnail. The original no longer fits, and the loader's 1024×128 answer would now be preferable, but the remembered mismatch suppresses the corrective request because it is a shrink. The new renderer can remain blank until a different size is requested or retryImage is called.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: missed-size suppression survives a change in raster viability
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

<!-- done: 5 findings, files read: 12 -->
