## A local edit can make an unrelated bake stale after it leaves the polling set
- where: packages/tiles/src/bakeLedger.ts:45 (BakeLedger.ask)
- scenario: Pan away from a tile with an asynchronous bake pending until polling moves it into the forgotten map. Edit an object outside that tile, then pan back after the tile's bake completes. Its result is marked stale and baked again. The same edit leaves the result fresh if the tile is still in the polling set.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: forgotten entries retain only the request frame and compare it to a global edit frame
- confidence: sure

## A release callback can leave a replacement payload behind after clear
- where: packages/tiles/src/cache.ts:156 (TileCache.clear)
- scenario: Cache two tiles backed by resources whose release callback can put a replacement. While clear releases the first tile, its callback replaces the second. The snapshot still points at the old second entry, so drop skips it and clear returns with one payload still owned and counted.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the clear snapshot does not cover entries installed by reentrant releases
- confidence: sure

## Trim can evict a tile pinned by an earlier release callback
- where: packages/tiles/src/cache.ts:148 (TileCache.trim)
- scenario: The cache must evict at least two tiles. Releasing the first tile updates the floor and pins the second eviction candidate. Trim still drops the newly pinned tile, which should stay held as a floor tile.
- evidence: read
- severity: medium
- fix:
- size: line
- cause: floor eligibility is tested only when constructing the eviction snapshot
- confidence: sure

## An edit made by a baker can leave a visible tile stale with no follow-up frame requested
- where: packages/tiles/src/pyramid.ts:176 (TilePyramid.run)
- scenario: Hold visible tile A fresh and have visible tile B missing. During B's bake callback, call dirty on a box wholly inside A, then return B's fresh payload. With fades disabled and the remaining prefetch already held, run returns stale A with pending zero and fading false. A caller following TileFrame's scheduling contract stops before A can rebake.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending only accounts for work captured before callbacks and for stale arrivals
- confidence: sure

## Partial trim leaves the cache over budget when one release throws
- where: packages/tiles/src/cache.ts:146 (TileCache.trim)
- scenario: Several unwanted tiles must be evicted to meet a lowered byte budget. The first tile's release throws after dropping its resource. Trim exits immediately with further evictable tiles still held over budget. Clear already continues past individual release errors before propagating one.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: eviction stops at the first release exception
- confidence: sure

## Changing the configured fade duration rewinds an active crossfade
- where: packages/tiles/src/levelFade.ts:74 (LevelFade.progress)
- scenario: A layer using the live fadeMs option exposed by packages/core/src/core/layers/tileHost.ts changes it from 100 to 200 ms when a zoom transition is 50 ms old. Its next frame can show about 25% of the new level after the previous frame showed 50%, even though the view is still headed to the same level.
- evidence: read
- severity: low
- fix:
- size: function
- cause: elapsed time is divided by the newest duration without preserving the prior mix
- confidence: sure

## A documented child lookup failure crashes a frame with a finer stand-in
- where: packages/tiles/src/pyramidPicture.ts:126 (Painter.fill)
- scenario: A custom scheme can name a finer key supplied by its wanted view and walk its parents, but cannot enumerate every sibling under one parent and throws RangeError from childrenOf, as TileScheme permits. Bake the finer key first, then zoom out while the parent tile is missing. Its held-child path sends fill into childrenOf, which aborts the whole frame before another stand-in can be drawn.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramidFiner.ts
- size: design
- cause: the painter assumes held-child paths imply that full child enumeration succeeds
- confidence: sure

## Fractional prefetch rings can stop stream coarsening before a level that fits
- where: packages/tiles/src/pyramidLevel.ts:41 (coarsenUntil)
- scenario: Use a plane stream with 128-pixel tiles, configured level 0, maxHeld 1, and a view at pxPerUnit 1 with box [238, 105, 240, 235] and ring 0.1. The full wanted counts at levels 0, -1, and -2 are 2, 4, and 1. The stream stays at level 0 and wants two tiles even though level -2 meets its configured limit.
- evidence: read
- severity: low
- fix: packages/tiles/src/stream.ts
- size: function
- cause: the shared coarsening search assumes wanted counts cannot grow at an intermediate level
- confidence: sure

## Stream updates can send a second notification after a loader disposes the stream
- where: packages/tiles/src/stream.ts:107 (TileStream.update)
- scenario: The first load synchronously calls dispose before returning its promise. Dispose clears the stream and calls onChange. The original update resumes after pump and calls onChange again despite having been superseded by teardown.
- evidence: read
- severity: low
- fix:
- size: line
- cause: update checks for disposal before pumping but does not recheck after calling the loader
- confidence: sure

## A stream can throw at its configured level even when a coarser level is available
- where: packages/tiles/src/stream.ts:120 (TileStream.wantedAt)
- scenario: A stream uses a scheme whose levelFor selects the display resolution, but whose source cannot name tiles above a maximum level. The preferred starting level is one above that maximum. shownCount reports it by throwing RangeError, which is turned into a count of zero. wantedAt then directly calls wanted at the unavailable level and throws instead of trying the next coarser level.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramidLevel.ts
- size: function
- cause: an unavailable count is treated as an empty level and the required listing is unguarded
- confidence: sure

## Put can return a tile whose payload its release callback already freed
- where: packages/tiles/src/cache.ts:100 (TileCache.put)
- scenario: Replace a cached GPU payload and have the old payload's release callback clear the cache during teardown. Clear frees the new payload as well. Put falls back to returning the newly allocated HeldTile even though it no longer owns the payload, so the caller can try to use a freed resource.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: design
- cause: the return type and fallback assume the key still exists after release
- confidence: sure

## A synchronous bake failure leaves a phantom in-flight bake
- where: packages/tiles/src/pyramid.ts:171 (TilePyramid.run)
- scenario: The whole-tile bake path in packages/core/src/core/layers/tileSplit.ts can throw from the draw callback before creating any resumable bake. The pyramid has already recorded the request. After recovery and an intervening edit, a successful bake of that key from current content is treated as the failed pre-edit bake and lands stale.
- evidence: read
- severity: medium
- fix: packages/tiles/src/bakeLedger.ts, packages/core/src/core/layers/tileSplit.ts
- size: function
- cause: a request is registered before calling the baker and synchronous failure does not retire it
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
