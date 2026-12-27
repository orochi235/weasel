## A newer alias load can install a bitmap that the deferred-close queue has just closed
- where: packages/renderer/src/images/bitmapHolds.ts:37 (closeAfterSettled)
- scenario: A custom loader deduplicates decodes across URL aliases. A is ready, an unrelated load B is pending, and releaseImage(A) queues A's bitmap behind B. Start alias C while B is still pending and have its loader take the still-open shared bitmap from the in-flight decoder. If B settles before C's promise continuation installs the bitmap, the queued close runs because C started after the ticket's cutoff. C then becomes ready with a closed bitmap.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/bitmapHolds.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: deferred close tracks load start cutoffs without tracking which loads can return the bitmap
- confidence: likely

## An unrelated stalled load can keep dropped bitmaps drawable indefinitely
- where: packages/renderer/src/images/bitmapHolds.ts:52 (closeAfterLoads)
- scenario: Start a fetch that stalls and keep an earlier image draw command in a command list. Release that earlier image, or let the budget drop it. The pending fetch has no relationship to the earlier image, but the queue keeps the retained bitmap open until the fetch settles. The command can continue drawing and re-uploading its pixels, and its decoded memory stays live outside the cache budget. The lifetime documentation says a draw command kept past a drop draws nothing unless the caller took a hold.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/bitmapHolds.ts, packages/renderer/src/images/imageCache.ts
- size: design
- cause: one global pending-load barrier applies to unrelated bitmaps
- confidence: sure

## Budget eviction drops an alias even when its backing bitmap must stay
- where: packages/renderer/src/images/imageBudget.ts:26 (nextToDrop)
- scenario: Two URL entries share the same 32 MB bitmap. Read one since the previous pass and leave the other cold. With a third independently owned cold bitmap available, land a new image that pushes the cache over budget. The pass can evict the cold alias first even though the recently read alias must stay and the eviction frees zero bytes. The pass still has to drop the independent image, and the next read of the evicted alias restarts its loader unnecessarily.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/imageBudget.ts
- size: function
- cause: byte accounting groups aliases but the eviction decision treats them independently
- confidence: sure

## Releasing a ready URL image leaves image-node tiles valid with the old pixels
- where: packages/renderer/src/images/imageCache.ts:329 (releaseImage)
- scenario: Render a URL image node into SceneViewCanvas tiles, release the source to reload it, then request a redraw with the same scene. If the URL is used only as an image node, no pattern texture registry entry is removed. There is no pending load to abandon, so releaseImage emits no event and leaves lateContentGeneration unchanged. The cached tile can keep drawing the old pixels without rereading the source and starting its replacement load.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: function
- cause: release notification depends on abandoned work rather than changed drawable content
- confidence: sure

## A mismatched SVG raster can replace one that was closer to the requested size
- where: packages/renderer/src/images/vectorRaster.ts:93 (landVectorRaster)
- scenario: A 512×512 SVG is held at natural size. Drawing it at 1024×1024 asks a custom bucketed rasterizer for 1024, but the next available rendition it answers is 4096×4096. The code closes the 512 raster and installs the 4096 raster, which is farther from the requested size and uses 64 MiB decoded for a 4 MiB target. The documented rule is to replace the held raster with a mismatched answer only if it is nearer the target.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/vectorRaster.ts
- size: function
- cause: checks direction of change without comparing distance to target
- confidence: sure

## A custom loader's first SVG raster can stay above the pixel ceiling
- where: packages/renderer/src/images/vectorRaster.ts:157 (rasterTarget)
- scenario: With an 8192-pixel texture limit, an SVG custom loader returns its natural-size 5000×5000 bitmap on the first request, then honors requested sizes. Drawing the image at 5000×5000 computes a capped 4096×4096 target. The old bitmap fits the texture side, however, so the fourfold shrink threshold blocks the capped request. The cache continues holding about 95 MiB for a vector raster whose documented ceiling is 64 MiB.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/openImage.ts, packages/renderer/src/images/vectorRaster.ts
- size: function
- cause: compulsory downscaling checks the texture side but omits the pixel ceiling
- confidence: sure

## Bitmap adoption accepts ordinary URLs and bypasses their decoding contract
- where: packages/renderer/src/images/imageCache.ts:235 (adoptBitmapSrc)
- scenario: Call adoptBitmapSrc('/icons/logo.svg', preview) using the declared string argument. It succeeds and overwrites that ordinary SVG URL's cache entry with the preview. Subsequent getImageBitmap calls at larger sizes keep returning the preview because adoption stores no SVG raster metadata or loader. Adoption is documented for names minted by bitmapSrc in another realm, but ordinary URLs pass its sole mint-origin guard.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/imageCache.ts, packages/renderer/src/images/bitmapNames.ts
- size: design
- cause: adoption accepts the full URL key space despite requiring a foreign bitmap name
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

<!-- done: 7 findings, files read: 10 -->
