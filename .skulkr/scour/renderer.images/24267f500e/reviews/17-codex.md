## A mismatched SVG raster can move farther from the requested size
- where: packages/renderer/src/images/vectorRaster.ts:79 (landVectorRaster)
- scenario: A custom SVG loader initially gives a 100×100 raster and answers a 200×200 grow request with an 800×800 raster, for example by selecting its only high-resolution variant → the cache replaces 100×100 with 800×800 because any grow is accepted, even though 800 is farther from 200. Its next draw at 200 cannot shrink to that target because the oversize answer also marked the target missed.
- evidence: read
- severity: medium
- size: function
- cause: direction-only comparison for mismatched raster sizes
- confidence: sure

## A scene with more than 256 broken images repeatedly reloads them
- where: packages/renderer/src/images/imageCache.ts:154 (startLoad)
- scenario: Open a document with 257 distinct image URLs from an unavailable host → when the 257th failure lands, the oldest error entry is deleted and the ready notification requests a redraw. The redraw asks for that now-idle source again. Its failure evicts another visible error and triggers another redraw. The scene keeps issuing loads and showing transient loading placeholders for images that already failed.
- evidence: read
- severity: medium
- size: design
- cause: failed-image eviction has no protection for sources still in active use
- confidence: sure

## A later load can install a shared bitmap after its deferred close
- where: packages/renderer/src/images/bitmapHolds.ts:37 (closeAfterSettled)
- scenario: A custom loader coalesces requests for two URLs that refer to the same decoded picture. The cache owns the bitmap under the first URL. While an unrelated load is pending, release the first URL, then ask the loader for the second before the deferred close has run. The loader captures the still-open bitmap and returns it after asynchronous work. If the unrelated load finishes first, the cutoff allows the bitmap to close while the second load is still pending. The second URL then becomes ready with a closed bitmap.
- evidence: read
- severity: medium
- fix: packages/renderer/src/images/imageCache.ts
- size: design
- cause: a deferred close only considers loads already started when the bitmap was dropped
- confidence: sure

## Adopting an ordinary SVG URL silently disables vector sizing
- where: packages/renderer/src/images/imageCache.ts:235 (adoptBitmapSrc)
- scenario: Pass '/logo.svg' and a decoded thumbnail to adoptBitmapSrc, which accepts strings and only rejects locally minted names → the cache reports ready but replaces or bypasses the SVG entry with a raster-only entry. A later getImageBitmap('/logo.svg', { width: 800, height: 800 }) keeps returning the thumbnail. The adoption API describes foreign runtime bitmap names and should reject an ordinary URL if it cannot preserve its loading policy.
- evidence: read
- severity: low
- size: design
- cause: adoption accepts sources outside its naming contract
- confidence: sure

## A re-entrant SVG loader can make the current read return a bitmap already closed
- where: packages/renderer/src/images/imageCache.ts:224 (getImageBitmap)
- scenario: A custom SVG loader checks its asset store when a larger raster is requested. If the asset was deleted, it synchronously calls releaseImage(src) and returns a rejected promise. The cache settles that re-raster and closes the old bitmap when there are no other loads or holds. The original getImageBitmap then reads the detached entry's bitmap and hands the caller the closed object instead of undefined. The same stale-entry read occurs if a loader synchronously adopts a replacement.
- evidence: read
- severity: low
- size: line
- cause: the cache entry is not checked after invoking the loader
- confidence: sure

## Budget eviction drops an alias even when another protected alias retains all its bytes
- where: packages/renderer/src/images/imageBudget.ts:30 (nextToDrop)
- scenario: A custom loader returns one 64 MB bitmap for two source aliases. A non-GL consumer recently reads one alias, while the other was read before the last pass. Loading an unrelated image puts the cache over budget. The algorithm evicts the older alias even though its bitmap adds zero reclaimable bytes because the newer alias is spared. The next read of the deleted alias has to load again although the same decoded image remains resident.
- evidence: read
- severity: low
- size: function
- cause: byte accounting groups shared bitmaps but victim selection operates independently on each alias
- confidence: sure

## A headless SVG raster can stay at its regrown size indefinitely
- where: packages/renderer/src/images/vectorRaster.ts:131 (floorIdle)
- scenario: A headless consumer with no live GL renderer loads a 512×512 SVG, draws it at 64×64, then draws it at 512×512 once. The regrow sets a floor of 512. If it subsequently draws only at 64×64, the floor requires eight more budget passes to expire. With no other images and the floor itself blocking a shrink, there are no further passes however many renders occur, so the oversized raster stays resident.
- evidence: read
- severity: low
- size: design
- cause: the headless idle clock advances only on bitmap landings that the floor can prevent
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
