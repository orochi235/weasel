## An unrelated renderer can evict failures that a slow canvas is still displaying
- where: packages/renderer/src/images/failedImages.ts:36 (addFailure)
- scenario: A canvas displays more than 256 broken image URLs. Between its redraws an unrelated animated canvas begins two frames, then another image load fails. The failure cache uses the fastest renderer's frame count without checking which canvas read the failed sources, so it forgets errors the slow canvas still displays. The ready notification redraws the slow canvas and sends those requests again. With staggered failures this can recur.
- evidence: read
- severity: medium
- fix: packages/renderer/src/cache/GLImageCache.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: failure age advances on unrelated renderer frames
- confidence: sure

## Releasing a failed image leaves its error painted in cached tiles
- where: packages/renderer/src/images/imageCache.ts:323 (releaseImage)
- scenario: A tiled SceneViewCanvas has baked the red error placeholder for a failed URL. The URL starts serving an image, the caller releases it, and the canvas redraws with the same scene and reusable tiles. The error entry is removed but neither image invalidation generation changes, so the tile can keep showing the error without starting a new load. The release documentation promises that retained pixels are drawn again and reread the source.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: explicit release invalidates retained content only for bitmap entries
- confidence: sure

## A rejected oversized SVG answer can become the next request and replace a usable raster
- where: packages/renderer/src/images/vectorRaster.ts:149 (missedTarget)
- scenario: The smallest live renderer supports 2048-pixel textures. A custom loader first supplies a 512×512 raster, then supplies a fixed 4096×4096 raster when asked for 1024×1024. The first oversized answer is refused, but on the next 1024-pixel draw the recorded answer scale bypasses the cap and asks for 4096×4096. If the loader returns that size again, landVectorRaster accepts it as an exact answer and closes the usable 512-pixel raster.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: fallback scale taken from an answer without reapplying the cap
- confidence: sure

## Retiring a closed runtime bitmap loses the key needed to free its GPU textures
- where: packages/renderer/src/images/bitmapNames.ts:65 (namedBitmap)
- scenario: A caller draws a runtime bitmap, closes it while still holding the object, and renders another frame before calling releaseImage with its name. The frame's retireLostNames scan removes the name without releasing its texture. The later releaseImage can no longer recover the bitmap key, so it cannot free the upload. The texture remains allocated while the caller retains the closed bitmap or until the renderer is disposed.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/imageCache.ts
- size: function
- cause: implicit retirement discards the bitmap key before freeing its texture
- confidence: sure

## A mismatched SVG raster is treated as exact when only one dimension matches
- where: packages/renderer/src/images/vectorRaster.ts:56 (landedScale)
- scenario: With a 2048-pixel texture limit, an SVG loader turns a 512×512 raster into a 4096×1024 answer to a 1024×1024 request. The height makes fitOf return the exact target scale. landVectorRaster skips the size and quality checks it uses for mismatched answers, replaces the usable raster, and clears the miss record. The next draw of the same size sees the oversized raster and requests 1024×1024 again. A loader that keeps supplying the same dimensions can keep that cycle running.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: dimension equality inferred from the minimum side ratio
- confidence: sure

## An SVG re-raster can land above the texture limit after a renderer joins
- where: packages/renderer/src/images/vectorRaster.ts:94 (landVectorRaster)
- scenario: A 4096×4096 re-raster starts while all renderers support it and a 1024×1024 raster is still usable. A second renderer with a 2048-pixel limit begins rendering before the request finishes. The answer exactly matches the old request, so it replaces and closes the usable raster without checking the current limit. The second renderer can lose the image while waiting for another asynchronous raster small enough to upload.
- evidence: read
- severity: low
- fix:
- size: function
- cause: exact answers bypass the current raster cap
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
