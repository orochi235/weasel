## Stream can exceed the tile cap at its starting level with no attempt to coarsen
- where: packages/tiles/src/stream.ts:104 (wantedAt)
- scenario: A plane stream with level 0, maxHeld 16, default 512-texel tiles, pxPerUnit 1, ring 0, and box [0, 0, 4096, 4096] starts at level 0 and returns 64 keys. Level -1 would yield 16, but the loop only explores finer levels from its starting point. The stream fetches and keeps all 64.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: starting level assumed to fit
- confidence: sure

## Throwing release stops cache clear before remaining tiles are freed
- where: packages/tiles/src/cache.ts:149 (clear)
- scenario: A two-payload cache has a release callback that throws for the first payload. Clearing removes that entry and propagates the exception before releasing the second payload or clearing floor pins. Clear should attempt all releases and clear its state even if a release fails.
- evidence: read
- severity: low
- fix:
- size: function
- cause: cleanup loop exits on first callback failure
- confidence: sure

## A full byte budget prevents rebaking a stale stand-in that is still visible
- where: packages/tiles/src/pyramid.ts:256 (bakeOrder)
- scenario: Use one on-screen tile, no floor or ring, a two-tile byte budget, and omit bytesPerTile. Bake the screen tile and its parent until full. Dirty an area in a sibling that meets the parent but leaves the screen tile fresh, then zoom to that sibling with its bake still pending. The parent is drawn stale and needs a replacement, but room is zero and bakeOrder skips every extra. Replacing the parent requires no extra cache slot and should remain eligible.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: byte room gates replacements as well as insertions
- confidence: sure

## A fading finer stand-in hides its already-held descendants from the draw plan
- where: packages/tiles/src/pyramid.ts:352 (finerHeld)
- scenario: Hold an opaque level-2 tile, newly bake its level-1 parent, then zoom out to level 0 while that parent is still fading. With finerLevels 2 and the level-0 tile missing, the level-1 parent can enter the draw plan at alpha zero while the opaque level-2 tile disappears. The level-2 tile should keep covering its area during the transition.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: descendant traversal stops at any held child
- confidence: sure

## Damage issued during the first bake call is lost if that bake defers
- where: packages/tiles/src/pyramid.ts:143 (run)
- scenario: The bake callback snapshots a missing tile, synchronously triggers a scene change that calls dirtyAll, and returns null to indicate that the snapshot will arrive later. The callback runs before defer records the key, so dirtyAll misses it. On arrival the tracked record has dirtiedAt -1 and the pre-edit snapshot is treated as fresh.
- evidence: read
- severity: low
- fix:
- size: function
- cause: pending bake registered after invoking caller code
- confidence: sure

## A fulfilled cancellation can become a permanently cached empty tile after a quick return
- where: packages/tiles/src/stream.ts:158 (pump)
- scenario: Start loading A, pan away so its signal aborts, and pan back before its promise settles. The scene streaming loader fulfills with an empty node list when the signal is aborted. The stream accepts that cancellation result as A's held payload and skips all subsequent loads of A while it is wanted. A should be loaded again after the canceled request settles.
- evidence: read
- severity: medium
- fix: packages/core/src/core/stream/streamScene.ts
- size: function
- cause: scene loader fulfills cancellation with a valid-looking payload
- confidence: sure

## An aborted ring load can jump ahead of newly visible tiles when retried
- where: packages/tiles/src/stream.ts:147 (pump)
- scenario: With maxConcurrent 1, a ring tile starts loading, a pan aborts it, and a second pan wants it in the ring again while a new on-screen tile is queued. When the aborted load rejects, the retry is unshifted to the head and takes the slot ahead of the visible tile. Retries should respect the latest update's screen-first ordering.
- evidence: read
- severity: low
- fix:
- size: function
- cause: canceled retries bypass the current priority order
- confidence: sure

## An abort listener can restart loads after disposing the stream
- where: packages/tiles/src/stream.ts:86 (update)
- scenario: A loader attaches an abort listener that synchronously disposes the stream. Panning away aborts the load and runs that listener, clearing the queue and setting disposed. The outer update then repopulates the queue and pumps new loads even though disposal has already finished.
- evidence: read
- severity: low
- fix:
- size: function
- cause: update proceeds after synchronous abort callbacks
- confidence: sure

## Disposing a stream retains the entire last wanted view
- where: packages/tiles/src/stream.ts:126 (dispose)
- scenario: An application keeps a disposed stream for diagnostics after visiting a large view. Its wanted array and wantedIds set still retain the full key set indefinitely although the stream will never consult either for another update. Disposal should release those references.
- evidence: read
- severity: low
- fix:
- size: line
- cause: incomplete disposal of wanted state
- confidence: sure

## A mixed-level floor can hide a pinned descendant needed for fallback
- where: packages/tiles/src/pyramid.ts:349 (finerHeld)
- scenario: A custom scheme pins a level-0 floor tile in one region and a level-3 floor tile inside a different region's visible level-0 tile. With finerLevels 0 and the visible tile missing, the lowest floor level is 0, so the recursion stops immediately and the pinned level-3 tile is never drawn. The floor fallback should use the pinned descendant covering that area.
- evidence: read
- severity: low
- fix:
- size: function
- cause: minimum floor level used as a descendant search limit
- confidence: sure

## Fractional floor limits can produce more tiles per side than requested
- where: packages/tiles/src/scheme.ts:155 (planeFloor)
- scenario: With 512 texels per tile, bounds [900, 0, 2334, 512], and floorTiles 2.9, the calculated level is 0 and fails fits. The one-level fallback returns level -1 without retesting it, giving three columns across [900, 2334]. Level -2 gives two columns and satisfies the stated bound.
- evidence: read
- severity: low
- fix:
- size: function
- cause: unverified one-level fallback assumes an integer cap
- confidence: sure

## An unlimited finer search visits exponentially many empty tiles after a large zoom out
- where: packages/tiles/src/pyramid.ts:353 (finerHeld)
- scenario: Keep a single level-12 tile, set finerLevels to Infinity, and jump to a missing level-0 tile containing it. With no intervening tiles held, the deepest cached level sets the search depth for every branch, even though almost every branch is empty. One visible tile can trigger over 22 million child visits for a single cached descendant.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: global deepest level drives traversal of empty subtrees
- confidence: sure

## Plane children can produce duplicate keys from an exact parent key
- where: packages/tiles/src/scheme.ts:82 (createPlaneScheme)
- scenario: With one texel per tile, keysMeeting([4503599627370496, 0, 4503599627370497, 1], 0) accepts the exact level-0 index 2^52. Its children need x indices 2^53 and 2^53+1, which round to the same number. The method then returns duplicate IDs and zero-width child bounds. The scheme should reject subdivision beyond exact geometry or represent the distinct children exactly.
- evidence: read
- severity: low
- fix:
- size: function
- cause: child index arithmetic bypasses exactness checks
- confidence: sure

## A stale fallback two levels away is never queued for refresh
- where: packages/tiles/src/pyramid.ts:251 (bakeOrder)
- scenario: Keep an old level-0 tile, edit it, and zoom to a region at level 2 while level-1 and level-2 requests remain outstanding. The level-0 tile is drawn as a stale stand-in, but even after its edit hold expires spare bake capacity can only reach level 1. The draw planner accepts the stale fallback at level 0 while the bake planner never considers refreshing it.
- evidence: read
- severity: low
- fix:
- size: design
- cause: fallback draws and stale bake candidates use different level ranges
- confidence: sure

## Files read

packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 14 findings, files read: 5 -->
