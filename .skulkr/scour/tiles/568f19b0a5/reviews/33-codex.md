## An unrelated edit makes a forgotten bake arrive stale
- where: packages/tiles/src/bakeLedger.ts:45 (BakeLedger.ask)
- scenario: Start a bake for A that returns null, pan far enough for A's ledger entry to be trimmed, and edit a disjoint tile B. Returning to A marks its unchanged payload stale and schedules a second bake. The same edit leaves A fresh if its entry has yet to be trimmed.
- evidence: read
- severity: medium
- size: design
- cause: forgotten entries lose spatial invalidation
- confidence: sure

## A failed bake can leave an outstanding record for a job that never started
- where: packages/tiles/src/pyramid.ts:170 (TilePyramid.run)
- scenario: A synchronous baker throws while allocating the texture for A, before starting any work. The caller catches the error and edits A. When allocation succeeds and the next bake returns freshly rendered content, the record from the failed attempt makes the fresh result stale and schedules another bake.
- evidence: read
- severity: low
- size: function
- cause: failed submission leaves its ledger entry active
- confidence: sure

## Trimming can evict a tile pinned by a release callback
- where: packages/tiles/src/cache.ts:147 (TileCache.trim)
- scenario: A trim needs to evict two tiles. Releasing the first updates the floor with pinFloor to include the second. The second is still in the eviction snapshot and is released even though it is now pinned.
- evidence: read
- severity: low
- size: line
- cause: eviction eligibility checked only when taking the snapshot
- confidence: sure

## A replacement can return an already released tile
- where: packages/tiles/src/cache.ts:100 (TileCache.put)
- scenario: Replace A while its old payload's release callback clears the cache. Clear releases the replacement too. The outer put falls back to returning that replacement as the held tile even though get returns undefined and its payload has been freed.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: design
- cause: missing entry after release is masked by the replacement object
- confidence: sure

## An edit made during a bake can leave a visible tile stale with no frame requested
- where: packages/tiles/src/pyramid.ts:176 (TilePyramid.run)
- scenario: A is fresh and on screen, and neighboring B is missing. While baking B, the callback edits content well inside A and then returns a fresh payload for B. The bake order was already built without A. With fades disabled and no other work, the result draws stale A with pending zero, so a caller using the frame's scheduling signal does not request the frame that will rebake A.
- evidence: read
- severity: medium
- size: function
- cause: pending counts only work identified before bake callbacks
- confidence: sure

## Prefetch can stop one frame before old tiles become reclaimable
- where: packages/tiles/src/pyramidReclaim.ts:45 (reclaimableBytes)
- scenario: With maxBytes 2, unit-sized payloads, no bytesPerTile hint, ring zero and fades disabled, draw two level-zero screen tiles. Jump to a disjoint one-tile view at the same level. Both old tiles were just drawn and give no prefetch room. The new screen tile bakes, trim evicts one old tile, and pending is zero. The new parent would fit by evicting the other old tile on the next frame, but an idle caller has no signal to request it.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: temporary prefetch deferral is treated as settled
- confidence: sure

## Fractional rings can stop stream coarsening before a level that fits
- where: packages/tiles/src/stream.ts:127 (TileStream.wantedAt)
- scenario: Use 256-unit level-zero tiles, level 0, maxHeld 1, and ring 0.25. Use a one-unit square centered at (1561.6, 1126.4), with pxPerUnit 1. Level 0 wants two tiles, level -1 wants four, and level -4 wants one. The search stops at the first increase, loads two level-zero tiles, and misses the coarser level that fits.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramidLevel.ts
- size: function
- cause: fractional ring counts are assumed to be monotone
- confidence: sure

## Disposing from a disposal notification recursively disposes the stream
- where: packages/tiles/src/stream.ts:139 (TileStream.dispose)
- scenario: A stream owner disposes from onChange when its final load settles. dispose clears the counts and calls onChange again. The same completion condition still holds, so the callback disposes again until the stack overflows.
- evidence: read
- severity: low
- size: line
- cause: disposal has no already-disposed guard
- confidence: sure

## A throwing release can leave an outdated replacement marked fresh
- where: packages/tiles/src/pyramid.ts:207 (TilePyramid.arrive)
- scenario: A stale tile is being rebaked across frames. A further edit meets the in-flight bake. When the bake returns its pre-edit payload, put installs it and the old payload's release throws. The ledger's invalidation never reaches the installed payload, and after the caller catches the error subsequent frames see a fresh cache entry and never rebake it.
- evidence: read
- severity: medium
- fix: packages/tiles/src/cache.ts
- size: function
- cause: invalidation is applied after a fallible release
- confidence: sure

## A finer tile can prevent fresh content from replacing stale fallback in the rest of a spot
- where: packages/tiles/src/pyramidPicture.ts:142 (Painter.standIn)
- scenario: Zoom from level 0 to 1 while the old level-zero tile is missing. A stale level-minus-one ancestor fills the view, and a cached level-two tile covers one quadrant of the level-one spot. When a fresh level-one bake arrives and the transition is at mix zero, standIn rejects the whole spot because one quadrant has a finer tile. In the other quadrants, fill draws the stale ancestor while the fresh tile is at its initial zero share. Without the finer tile, the stale-stand-in bypass displays the same fresh bake immediately.
- evidence: read
- severity: medium
- size: function
- cause: a per-spot finer path check masks stale fallback in uncovered quadrants
- confidence: sure

## Forgotten bake metadata grows with every abandoned view
- where: packages/tiles/src/bakeLedger.ts:73 (BakeLedger.trim)
- scenario: A baker returns null while waiting on a shared resource, with no per-tile job to cancel. Pan across new tiles during the wait. Each trimmed tile leaves an id and timestamp behind. Once the resource is ready, later frames bake the current view successfully, but all the ids from the old views remain for the lifetime of the pyramid unless revisited. Even clear retains them.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: design
- cause: pending polls and independently completable jobs share one lifetime
- confidence: sure

## A release error can leave a settled stream above its held bound
- where: packages/tiles/src/stream.ts:225 (TileStream.trim)
- scenario: Load a view and an ahead view whose union is larger than maxHeld. Update to the same current view without an ahead view. Several old tiles now need releasing. If the first release throws, trim stops, and with all current tiles already held there is no load settlement to resume eviction. The stream retains unwanted payloads above its bound until another update or disposal.
- evidence: read
- severity: low
- size: function
- cause: first release error aborts the trim
- confidence: sure

## Files read

packages/tiles/src/bakeLedger.ts
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/levelFade.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/pyramidFiner.ts
packages/tiles/src/pyramidLevel.ts
packages/tiles/src/pyramidPicture.ts
packages/tiles/src/pyramidReclaim.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 12 findings, files read: 11 -->
