## Concurrent image failures are evicted in completion order
- where: packages/renderer/src/images/failedImages.ts:31 (addFailure)
- scenario: A gallery reads 257 broken thumbnail URLs in one synchronous pass. The most recently read thumbnail fails first, then the other requests fail. With no renderer frame protecting the entries, the final failure evicts that first completion even though older reads are eligible. Returning to the newest thumbnail starts a redundant load.
- evidence: read
- severity: low
- fix:
- size: function
- cause: insertion order follows rejection order instead of read order
- confidence: sure

## Split clamp pieces falsely retain narrowed geometry types
- where: packages/renderer/src/images/clampedPieces.ts:30 (clampedPieces)
- scenario: A typed export helper passes a 100-pixel-wide quad with `width: 100 as const`, sampling x=-10 through x=90 of a 100-pixel bitmap. The function returns a 10-pixel edge piece and a 90-pixel interior piece, both typed as having width 100. A downstream consumer can use either piece where the type requires a 100-pixel-wide quad.
- evidence: read
- severity: low
- fix:
- size: design
- cause: generic return preserves refinements of fields the split rewrites
- confidence: sure

## The budget can retire a live runtime bitmap name through a loaded alias
- where: packages/renderer/src/images/imageBudget.ts:38 (nextToDrop)
- scenario: A custom loader supplies a generated bitmap under a URL, and the caller also uses `bitmapSrc(bitmap)` for a thumbnail and keeps a strong reference as documented. While the thumbnail is offscreen, another image landing pushes the cache over budget. Eviction of the URL closes the shared bitmap and retires the runtime name, so the thumbnail cannot draw again when scrolled into view. The runtime-name API promises that its bitmap survives budget eviction.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/bitmapNames.ts, packages/renderer/src/images/bitmapHolds.ts
- size: design
- cause: budget eligibility ignores runtime names when the bitmap is also cache-owned
- confidence: sure

## A failed substitute size blocks a known usable SVG request
- where: packages/renderer/src/images/vectorRaster.ts:146 (missedTarget)
- scenario: A custom SVG loader accepts natural, 100px, and 800px requests, returning a 400px raster for the 800px request because its service caps that variant. After zooming out, the cache shrinks to 100px. Zooming back in makes it ask for 400px directly, which the loader rejects because it exposes that raster only through the 800px variant. Further 800px draws stay at 100px even though the original request is known to return 400px. Another draw at the original size should fall back to that request.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: a previous answer's size is treated as a supported request with no fallback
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
