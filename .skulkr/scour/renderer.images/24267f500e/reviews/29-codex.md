## Failure eviction can discard a more recently read source first
- where: packages/renderer/src/images/failedImages.ts:39 (addFailure)
- scenario: A batch of broken URLs is requested outside a renderer. An early request fails slowly and a later request fails quickly. Once enough further sources fail to trigger eviction and neither source has a protected read, the later request is evicted first because it failed first. The earlier request had the older last read and should be evicted first.
- evidence: read
- severity: low
- size: function
- cause: failure insertion order reflects completion order for pending loads
- confidence: sure

## A failed substitute raster size blocks a known better answer
- where: packages/renderer/src/images/vectorRaster.ts:178 (rasterTarget)
- scenario: A custom SVG loader answers an 800px request with a usable 400px bitmap, but rejects direct 400px requests. After the SVG is drawn small long enough to shrink to 100px, drawing it at 800px again selects the remembered 400px size as a substitute. Once that request fails, every 800px read continues selecting and rejecting the failed substitute, leaving the 100px raster indefinitely. Asking at 800px can still recover the sharper 400px bitmap.
- evidence: read
- severity: medium
- size: function
- cause: failed substitute suppresses the original target
- confidence: sure

## An over-limit SVG raster can reach WebGL before its replacement lands
- where: packages/renderer/src/images/imageCache.ts:223 (getImageBitmap)
- scenario: An application preloads a 4096px-wide SVG while no renderer is alive, then shows it on a context with a 2048px texture limit. The first sized read queues a smaller raster but returns the cached 4096px bitmap to the image painter. The WebGL upload throws a RangeError before the replacement can land. The draw needs an uploadable raster or a placeholder while the smaller one is pending.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/vectorRaster.ts
- size: function
- cause: sized reads return a held raster even when it exceeds the current texture side
- confidence: sure

## Files read

packages/renderer/src/images/bitmapHolds.ts
packages/renderer/src/images/bitmapNames.ts
packages/renderer/src/images/bitmapOwners.ts
packages/renderer/src/images/clampedPieces.ts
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
<!-- done: 3 findings, files read: 14 -->
