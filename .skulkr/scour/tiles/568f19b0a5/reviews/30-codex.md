## A reentrant cache replacement leaves phantom bytes in the cache
- where: packages/tiles/src/cache.ts:92 (TileCache.put)
- scenario: Put B over A and let A's release callback put C at the same key. The outer put overwrites C without freeing it or subtracting its size. The cache should retain one correctly accounted payload and release displaced payloads.
- evidence: read
- severity: low
- fix:
- size: function
- cause: release callback runs before replacement is installed
- confidence: sure

## Ledger trimming can mark successive fresh arrivals stale
- where: packages/tiles/src/bakeLedger.ts:53 (BakeLedger.ask)
- scenario: Pan through enough unresolved tiles to overflow the forgotten ledger, then edit and revisit a view with more tiles than the configured minimum ledger count. Once the global fallback applies, each first arrival is presumed stale. When the presumed stale IDs from multiple views exceed the bound, trimming can discard an ID before its replacement is asked for, so a returning tile can be marked stale on successive fresh arrivals instead of being presumed stale once.
- evidence: read
- severity: low
- fix:
- size: design
- cause: trimming loses whether a tile already paid for the global fallback
- confidence: likely

## Old offscreen tiles can block all new prefetches at the byte limit
- where: packages/tiles/src/pyramid.ts:139 (TilePyramid.run)
- scenario: With a finite byte budget and room reserved for prefetch, pan to a view whose screen and floor tiles are already cached but whose ring has moved to uncached tiles. If prior-view tiles fill the cache exactly, room is zero and trim has no reason to evict anything. Repeated frames cannot exchange the unused tiles for the new ring or missing parent tiles.
- evidence: read
- severity: medium
- fix: packages/tiles/src/cache.ts
- size: design
- cause: prefetch admission counts replaceable tiles as reserved bytes
- confidence: sure

## Distinct draw pairs collide when scheme IDs contain spaces
- where: packages/tiles/src/pyramidPicture.ts:150 (Painter.draw)
- scenario: A custom scheme uses names as IDs. The on-screen area and stand-in pairs ("north east", "parent") and ("north", "east parent") have identical concatenated keys. When both appear in the picture, the second contribution increases the first quad's alpha and its own area loses the quad. Tile IDs are required to be unique but may contain spaces.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ambiguous composite key encoding
- confidence: sure

## An update issued by an abort listener is overwritten by the older view
- where: packages/tiles/src/stream.ts:88 (TileStream.update)
- scenario: Start a load for view A, then update to B. Its synchronous abort listener calls update for C. The inner update installs C's queue, then the outer update replaces it with B's queue while the update counter still belongs to C. When the aborted load settles, the stream starts loading for B even though C was the last view supplied.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: update commits after abort callbacks without checking its generation
- confidence: sure

## A throwing release or error callback during load settlement produces an unhandled rejection
- where: packages/tiles/src/stream.ts:166 (TileStream.pump)
- scenario: Dispose a stream while a fetch is finishing, then let its late payload resolve and let release throw while cleaning up that payload. The finally block runs, but the exception rejects the discarded promise returned by then. The same happens when onError throws while reporting a load failure. The rejection reaches the host's unhandled-rejection handler instead of a stream-owned error path.
- evidence: read
- severity: low
- fix:
- size: design
- cause: no error path for exceptions in asynchronous settlement handlers
- confidence: sure

## The level search misses a fitting coarser level across a long aligned edge
- where: packages/tiles/src/pyramidLevel.ts:39 (coarsenUntil)
- scenario: With 512-texel plane tiles, level 0, ring 0, and a view box [1048575, 10, 1048577, 20], a stream capped at one held tile sees two tiles across the x edge at 1048576. The count stays two through level -11 and drops to one at -12. The eight-level search gives up at level 0, so the stream loads both tiles despite a fitting coarser level.
- evidence: read
- severity: low
- fix: packages/tiles/src/stream.ts
- size: design
- cause: equal-count cutoff stops at aligned tile boundaries
- confidence: sure

## The frame reports stale tiles that contribute no draw
- where: packages/tiles/src/pyramidPicture.ts:141 (Painter.draw)
- scenario: Begin a level fade toward an already held but stale target, for example by marking the cache dirty immediately before zooming back to a cached level and passing a zero-tile budget. The target has weight zero on the first fade frame. If the old lead is fresh, the target emits no quad but still enters the frame's list of stale tiles drawn on screen.
- evidence: read
- severity: low
- fix:
- size: line
- cause: stale reporting precedes the positive-share check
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
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 8 findings, files read: 10 -->
