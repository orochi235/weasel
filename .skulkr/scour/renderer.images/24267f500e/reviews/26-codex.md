## A later load can install a bitmap closed by an earlier load's settlement
- where: packages/renderer/src/images/bitmapHolds.ts:38 (closeAfterSettled)
- scenario: A custom loader shares a bitmap across source aliases. A is loaded, an unrelated slow load starts, and A is released. The bitmap remains open while the slow load runs. Loading alias B during that window captures the same open bitmap and awaits further work. The slow load finishes before B. The deferred close ignores B because it began after the drop, so B installs a closed bitmap and reports ready.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/deferredCloses.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: drop-time load cutoff ignores subsequent borrowers
- confidence: sure

## A failed image used by a static canvas is retried when another canvas is busy
- where: packages/renderer/src/images/failedImages.ts:36 (addFailure)
- scenario: A static canvas reads a broken image and paints its error placeholder. A second canvas keeps rendering and encounters 256 other broken URLs. Failure eviction uses the busiest renderer's frame count, so the static canvas's failure can become idle while its error placeholder is still on screen. The new failure fires the global ready notification and a redraw can fetch the original broken URL again, defeating the protection for failures still in use.
- evidence: read
- severity: low
- fix: packages/renderer/src/cache/GLImageCache.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: global frame aging has no failure-to-renderer association
- confidence: sure

## An SVG loader's oversized answer can make the cache request and install an oversized raster
- where: packages/renderer/src/images/vectorRaster.ts:149 (missedTarget)
- scenario: With a 4096px cap, a custom SVG loader answers the initial request with a 1024px square and a sized request with its 8192px square variant. A 2048px draw first rejects that answer because the held raster fits the cap. The next 2048px draw uses the recorded answer scale to request 8192px. When the loader again returns 8192px, the exact-size branch accepts it and closes the usable 1024px raster. A renderer with a 4096px texture limit can no longer upload the image.
- evidence: read
- severity: medium
- fix: 
- size: function
- cause: learned fallback bypasses raster limits
- confidence: sure

## An SVG answer that matches only one axis skips the texture size check
- where: packages/renderer/src/images/vectorRaster.ts:98 (landVectorRaster)
- scenario: A 1024×1024 SVG has a usable initial raster. For a request at 2048×2048 a custom loader returns a 2048×8192 raster. The fallback scale is the minimum of both axis ratios and equals 2, so the result takes the exact-match branch and replaces the usable bitmap. The dimension mismatch should trigger the comparison that rejects this answer on a renderer capped at 4096px.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: scale equality is treated as dimension equality
- confidence: sure

## A remembered SVG resize miss can block adaptation to a smaller renderer limit
- where: packages/renderer/src/images/vectorRaster.ts:177 (rasterTarget)
- scenario: A 2048px square SVG is drawn at 512px. A custom loader returns 384px for the shrink request, and the cache keeps 2048px because it covers the request. A new renderer supports textures up to 512px. At the same drawn size the held raster is now too big to upload, but the previous miss suppresses the request outright, so the loader's usable 384px answer cannot be reconsidered under the new cap.
- evidence: read
- severity: low
- fix:
- size: function
- cause: resize misses survive a change in bitmap eligibility
- confidence: sure

## Failure eviction can discard a bitmap adopted during an earlier eviction callback
- where: packages/renderer/src/images/imageCache.ts:151 (startLoad)
- scenario: Several failed image-pattern sources age out together, including foreign bitmap name B. Forgetting the first tracked failure invalidates the texture registry synchronously. A registry subscriber adopts a bitmap for B in response. The precomputed eviction list still includes B, so the outer loop forgets the newly ready entry and closes the adopted bitmap. Eviction should apply only to the failure selected before the callback.
- evidence: read
- severity: low
- fix:
- size: function
- cause: failure eviction uses stale source keys after subscriber callbacks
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

<!-- done: 6 findings, files read: 12 -->
