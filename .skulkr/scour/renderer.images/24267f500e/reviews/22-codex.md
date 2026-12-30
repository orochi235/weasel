## An idle renderer prevents the failed-image cache from pruning
- where: packages/renderer/src/images/failedImages.ts:31 (addFailure)
- scenario: Leave a renderer mounted on a static canvas, then use the image cache to load many distinct broken URLs for thumbnails or offscreen work. With no new GL frames, the oldest failure always has fewer than two frames against its mark, even if nobody has read it again. Every failed URL stays strongly held past the 256-entry target.
- evidence: read
- severity: medium
- fix: same file
- size: design
- cause: pruning measures unrelated renderer frames without read progress
- confidence: sure

## A re-entrant texture lookup can win back an alias during its eviction
- where: packages/renderer/src/images/imageBudget.ts:39 (nextToDrop)
- scenario: Two pattern sources share a bitmap and both are old enough to drop. With the cache over budget, the pass removes the newer alias and notifies texture subscribers before removing the second alias. A synchronous texture subscriber can touch the other alias, protecting the shared bitmap for the rest of the pass. The first pattern now loses its source and reloads on its next read although dropping it freed no bitmap bytes.
- evidence: read
- severity: low
- fix: packages/renderer/src/images/imageCache.ts
- size: design
- cause: shared bitmap eligibility is checked across separate observable removals
- confidence: sure

## A closed named bitmap can survive the next tiled frame
- where: packages/renderer/src/images/bitmapNames.ts:21 (bitmapNameGeneration)
- scenario: Bake a tiled layer containing a runtime bitmap, close the bitmap directly while still holding the object, and request a redraw with the scene unchanged. The tile host polls bitmapNameGeneration while building commands and reuses the old tile. The renderer retires the name only afterward, when it builds its retained-surface stamp. A fully baked frame may request no follow-up, leaving the closed picture visible.
- evidence: read
- severity: medium
- fix: same file
- size: function
- cause: the generation is read before closed names are retired
- confidence: sure

## A wrong-size SVG response can bypass the texture cap and repeat forever
- where: packages/renderer/src/images/vectorRaster.ts:94 (landVectorRaster)
- scenario: With a 4096 texture limit, a custom SVG loader reports a 100×100 natural size and initially returns 100×100. It answers a 400×400 raster request with 400×5000. The limiting ratio equals the requested scale, so the cache treats the answer as exact and replaces the usable bitmap with one the renderer cannot upload. The next read detects the cap violation and requests 400×400 again. The same answer causes another image-ready redraw and repeats the cycle.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: limiting scale is used as proof of an exact-size response
- confidence: sure

## A previously rejected SVG request becomes eligible on every read
- where: packages/renderer/src/images/vectorRaster.ts:149 (missedTarget)
- scenario: With a 4096 texture limit and a usable 100×100 SVG raster, a size-limited custom loader answers 1600×1600 with 5000×400, then answers the 400×400 fallback with 5000×500. Both replacements lose to the usable raster. Since both requests are now in the missed map, the next 1600×1600 read reissues the original request. Its rejected response never changes that decision, so image-ready redraws can keep the requests going.
- evidence: read
- severity: low
- fix: same file
- size: function
- cause: a known fallback miss re-enables the original miss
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
