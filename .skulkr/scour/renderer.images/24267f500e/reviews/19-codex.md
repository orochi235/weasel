## A load started during deferred close can install a closed bitmap
- where: packages/renderer/src/images/bitmapHolds.ts:36 (closeAfterSettled)
- scenario: A custom loader deduplicates decoded images shared by multiple URL aliases. Release the last cached alias while an unrelated load B is pending, then request another alias C for the same bitmap. If B settles before C delivers the bitmap, the deferred close runs because C started after the ticket's cutoff. C then installs the closed bitmap as ready and draws nothing.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/deferredCloses.ts
- size: design
- cause: close cutoff excludes newer in-flight aliases
- confidence: sure

## A synchronous loader callback can make a cache read return a closed raster
- where: packages/renderer/src/images/imageCache.ts:225 (getImageBitmap)
- scenario: A custom SVG loader releases its source while handling a sized request, for example when the backing resource has been removed. The loader is called synchronously from maybeReraster, releaseImage removes the entry and settles the re-raster, and the initiating getImageBitmap returns entry.bitmap from the detached entry after it has closed. The read should reflect the eviction.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale entry read after loader reentry
- confidence: sure

## A vector answer farther from the target can replace a better raster
- where: packages/renderer/src/images/vectorRaster.ts:93 (landVectorRaster)
- scenario: A custom loader serves a 100×100 SVG and answers a 200×200 request with its next available preset, 1024×1024. The new raster is farther from the target than the existing one, yet it replaces it. The same draw size then keeps the oversized raster because the target is recorded as missed and shrink skips missed targets. The documented nearer-size rule should keep the 100×100 raster.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: direction check accepts arbitrary overshoot
- confidence: sure

## A discarded vector answer re-enables an unrelated failed scale
- where: packages/renderer/src/images/vectorRaster.ts:85 (landVectorRaster)
- scenario: Hold a 100×100 SVG raster. A 400×400 request fails. A subsequent 200×200 request returns a 50×50 fallback which the cache discards. The next 400×400 draw tries the failed request again even though no raster landed and nobody called retryImage.
- evidence: read
- severity: low
- fix:
- size: line
- cause: failures cleared before deciding whether to install
- confidence: sure

## An unrelated pending load delays GPU cleanup past the last export hold
- where: packages/renderer/src/images/bitmapHolds.ts:102 (holdImageBitmaps)
- scenario: An export holds a bitmap while an unrelated image is loading. Release the exported source and draw the saved command, which uploads its bitmap again. The drop put the bitmap only in afterLoads, so releasing the last hold skips the re-uploaded texture. With a stalled load, that GPU allocation survives until the renderer collects the bitmap or is disposed. The last hold should free the re-uploaded texture even if bitmap close still has to wait.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending-load queue bypasses hold cleanup
- confidence: sure

## Correcting a texture cap can discard the resolution needed by another view
- where: packages/renderer/src/images/vectorRaster.ts:160 (rasterTarget)
- scenario: A small view and a large view have already established a 4096-pixel floor, and the shared SVG raster is at 4096. A renderer with a 2048 texture limit opens, then the small view asks for its 128-pixel thumbnail first. The exceedsSide path ignores the floor and requests 128, leaving the large view with a blurry raster until it grows again. Correction should preserve the floor up to the new 2048-pixel cap.
- evidence: read
- severity: low
- fix:
- size: line
- cause: cap correction bypasses shared resolution floor
- confidence: sure

## A collected bitmap name can return no bitmap while retained pixels still count as current
- where: packages/renderer/src/images/bitmapNames.ts:59 (namedBitmap)
- scenario: A runtime image pattern was drawn into a retained surface and its owner drops its last strong reference. Once the weak reference clears, an image lookup reports the name missing. The retained surface still sees the old generation until the finalizer runs, which can happen later or never. Observed collection should invalidate retained pixels as well.
- evidence: read
- severity: low
- fix: packages/renderer/src/retain/retainStamp.ts, packages/core/src/canvas/tileHosts.ts
- size: design
- cause: invalidation waits for asynchronous finalization
- confidence: likely

## An SVG data URI with MIME whitespace takes the raster path
- where: packages/renderer/src/images/imageLoader.ts:30 (isVectorImageSrc)
- scenario: A caller supplies a browser-loadable SVG data URI with a space after the scheme, such as `data: image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>`. Data URL processing strips whitespace around the media type. The classifier rejects it as an SVG and the window cache never re-rasterizes it on zoom. The worker also tries to decode it as a raster instead of requesting a rasterized copy from the page.
- evidence: read
- severity: low
- fix:
- size: line
- cause: classifier omits data URL MIME whitespace trimming
- confidence: sure

## Reset drops decoded bitmaps without releasing their resources
- where: packages/renderer/src/images/imageCache.ts:377 (_resetImageCacheForTests)
- scenario: The PDF browser test loads a real decoded bitmap through the cache and calls reset in its finally block. Reset clears the entries and ownership tracking without closing the decoded bitmap or releasing its textures. It also leaves existing imageLoadsSettled waiters attached to abandoned loads until their loaders settle. Reset should tear down each entry before replacing the cache bookkeeping.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/bitmapHolds.ts
- size: function
- cause: reset bypasses entry teardown
- confidence: sure

## Files read

packages/renderer/src/images/bitmapHolds.ts
packages/renderer/src/images/bitmapNames.ts
packages/renderer/src/images/deferredCloses.ts
packages/renderer/src/images/imageBudget.ts
packages/renderer/src/images/imageCache.ts
packages/renderer/src/images/imageLoader.ts
packages/renderer/src/images/imageReads.ts
packages/renderer/src/images/imageTypes.ts
packages/renderer/src/images/openImage.ts
packages/renderer/src/images/vectorRaster.ts

<!-- done: 9 findings, files read: 10 -->
