## Failed-image eviction follows completion order for loads that finish out of order
- where: packages/renderer/src/images/failedImages.ts:39 (addFailure)
- scenario: Start a slow broken image, then start and read other broken images that fail sooner. With neither set protected by a current frame or recent pending reads, the slow failure is inserted behind newer reads. When the cache exceeds 256 failures it drops a more recently read failure first, so revisiting that image starts another load while the older unread failure stays cached.
- evidence: read
- severity: low
- fix:
- size: function
- cause: insertion order used as read order
- confidence: sure

## A raster covering the requested pixel dimensions can be rejected as too small
- where: packages/renderer/src/images/vectorRaster.ts:87 (servesBetter)
- scenario: A custom SVG loader declares 101×51, supplies that initial raster, and answers the 25×12 thumbnail request with a 26×12 bitmap because its rasterizer rounds the width up. The returned bitmap covers the size requested on both axes. The height ratio 12/51 still falls below 0.25, so the cache rejects the thumbnail, remembers the rejection, and keeps the 101×51 raster on subsequent reads.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: comparing mismatched answers to an unrounded scale
- confidence: sure

## Failure of a substitute raster size prevents retrying a known better size
- where: packages/renderer/src/images/vectorRaster.ts:177 (rasterTarget)
- scenario: A custom loader starts a 100×100 SVG at natural size, answers a 400×400 request with 300×300, and successfully shrinks to 50×50 later. When the large view returns, the cache asks for 300×300 directly. If the loader rejects that non-bucket request, subsequent 400×400 reads choose the failed substitute and stop, even though requesting 400×400 again can restore the known 300×300 answer.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: failed substitute masks original target
- confidence: sure

## Split quads retain input-only coordinate types in the return value
- where: packages/renderer/src/images/clampedPieces.ts:30 (clampedPieces)
- scenario: Pass a quad at x=0 with width=20 and source x=-1, width=2 to a 10-pixel-wide bitmap, using `as const` for the placement. The result type says every piece still has x of type 0 and width of type 20. The in-bounds piece actually starts at x=10 and is 10 units wide, so an assignment to a literal coordinate type can pass typechecking with the wrong runtime value.
- evidence: read
- severity: low
- fix:
- size: design
- cause: rewritten geometry retains the input subtype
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

<!-- done: 4 findings, files read: 14 -->
