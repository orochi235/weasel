## A failed fallback scale blocks a previously successful SVG size
- where: packages/renderer/src/images/vectorRaster.ts:179 (rasterTarget)
- scenario: A custom SVG loader starts at 100×100, answers an 800×800 request with a 400×400 bitmap, supports a later shrink to 100×100, and rejects an explicit 400×400 request. Drawing at 800×800 again redirects to 400×400 because that was the earlier answer. Once that request fails, every subsequent 800×800 draw selects the failed fallback and stops, leaving the 100×100 raster. The cache can still get a better bitmap by issuing the original 800×800 request.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/vectorRaster.ts
- size: function
- cause: fallback selection ignores failed scales
- confidence: sure

## Split quads can violate the coordinate types in their return value
- where: packages/renderer/src/images/clampedPieces.ts:30 (clampedPieces)
- scenario: A caller passes a 100×100 destination quad inferred from an `as const` literal with a source rectangle spanning x=-10 through x=90 on a 100-pixel bitmap. The function returns pieces whose widths are 10 and 90, while TypeScript still types each piece's width as the literal 100. The result type should describe the rewritten coordinates and preserve the caller's extra fields.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/clampedPieces.ts
- size: design
- cause: whole subtype returned after rewriting fields
- confidence: sure

## A deferred close retires a visible bitmap name without requesting a redraw
- where: packages/renderer/src/images/bitmapHolds.ts:53 (closeOnceUnheld)
- scenario: A canvas draws a runtime name made with `bitmapSrc` for a bitmap also owned by a loaded cache entry. Open an export hold and release the loaded entry. The release requests a redraw, but the runtime name still answers with the open bitmap, so that redraw keeps the picture. End the hold after the redraw and after all loads settle. The close retires the name and frees the texture without notifying the canvas, so its old pixels remain until another event redraws it.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/bitmapNames.ts, packages/renderer/src/images/imageReady.ts
- size: function
- cause: deferred name retirement has no redraw notification
- confidence: sure

## Replacing undrawn aliases can pin arbitrarily many bitmaps in the budget
- where: packages/renderer/src/images/imageCache.ts:244 (adoptBitmapSrc)
- scenario: Adopt the same bitmap under two foreign names and draw only the first in a static renderer. Replace the second with a new bitmap. The second inherits the first name's draw protection, so it cannot be evicted even though no frame has ever drawn it. Repeat with fresh aliases of the first bitmap. Every replacement is protected by the same static frame, so decoded memory can grow without a budget bound while the visible picture stays the same. The SVG re-raster path also transfers protection by bitmap identity.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLImageCache.ts, packages/renderer/src/images/imageBudget.ts
- size: design
- cause: draw history cannot distinguish sources sharing a bitmap
- confidence: sure

## Failures that complete out of order are evicted by completion order
- where: packages/renderer/src/images/failedImages.ts:39 (addFailure)
- scenario: Request 257 distinct URLs outside any renderer, with the first request failing second to last and a more recently read request failing first. Let all requests start before any failures arrive. At the 257th rejection both failures are eligible for eviction. The one that rejected first is removed even though the older read is still cached. Reading that more recently used broken URL again starts another load. Eviction should use the recorded read order.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/failedImages.ts
- size: function
- cause: Map insertion order follows rejection order
- confidence: sure

## Reading an SVG can return a raster too large for the renderer that requested it
- where: packages/renderer/src/images/imageCache.ts:223 (getImageBitmap)
- scenario: Preload a 3000×1500 SVG while no renderer is live, when the default side limit is 4096. Then draw it with a WebGL renderer whose maximum texture side is 2048. The sized read starts a capped re-raster but immediately returns the original 3000-pixel-wide bitmap. The image draw attempts to upload it and WebGLDevice throws a RangeError before the replacement is ready. A draw should get an uploadable raster or a placeholder during the downsize.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/vectorRaster.ts
- size: function
- cause: a pending cap correction leaves an unuploadable bitmap drawable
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

<!-- done: 6 findings, files read: 14 -->
