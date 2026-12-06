## Stream starts loading an over-cap level when its starting estimate is already too fine
- where: packages/tiles/src/stream.ts:105 (wantedAt)
- scenario: With 512-texel tiles, level 0, maxHeld 16, and a ring-free 4096 × 4096 view at one device pixel per world unit, it queues 64 level-0 tiles. Level -1 would fit exactly. The search only tests finer candidates and never checks whether the starting level fits.
- evidence: read
- severity: high
- fix:
- size: function
- cause: unchecked initial tile count
- confidence: sure

## Coarsening a stream can materialize the very tile list it needs to avoid
- where: packages/tiles/src/stream.ts:105 (wantedAt)
- scenario: The scene stream passes fixed level 0 and pxPerUnit 1 even when zoomed far out. With 512-unit cells and a world box one billion units a side, the initial call tries to enumerate trillions of tiles before any cap can be applied. The stream should estimate or limit enumeration before requesting a list.
- evidence: read
- severity: medium
- fix: packages/tiles/src/scheme.ts
- size: design
- cause: eager unbounded tile enumeration
- confidence: sure

## An abort listener can leave a disposed stream with queued or running work
- where: packages/tiles/src/stream.ts:86 (update)
- scenario: A loader registers an abort listener that disposes the stream when its request is canceled. Panning away triggers the listener synchronously. The outer update then reinstalls its wanted list and queue and calls pump, which can start new loads after disposal.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: state committed after synchronous abort callbacks
- confidence: sure

## Disposing a stream retains its last view's tile keys
- where: packages/tiles/src/stream.ts:122 (dispose)
- scenario: A caller keeps a disposed stream in an owner object. Clearing the queue and held and loading maps still leaves the full wanted list and its ID set reachable for as long as the owner retains the stream.
- evidence: read
- severity: low
- fix:
- size: line
- cause: wanted collections omitted from teardown
- confidence: sure

## Cache clear stops freeing tiles when a payload release throws
- where: packages/tiles/src/cache.ts:148 (clear)
- scenario: The cache holds two payloads and the release callback throws for the first during teardown. clear exits with the second payload still owned and the floor still pinned. A failed release should leave the rest of teardown able to run.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: release exception aborts teardown
- confidence: sure

## Polling a pending bake can erase evidence that an edit preceded its arrival
- where: packages/tiles/src/pyramid.ts:173 (defer)
- scenario: A bake starts in frame 1 and returns null. An edit hits it in frame 1, then polling in frame 2 returns null again. Pan across enough other pending tiles to forget its record, without further edits. When the old payload arrives, the forgotten record says it was asked for in frame 2, so the frame-1 edit fails the stale-arrival check.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: last poll overwrites original request age
- confidence: sure

## One forgotten bake causes unrelated fresh tiles to be baked twice indefinitely
- where: packages/tiles/src/pyramid.ts:187 (arrive)
- scenario: Pan past enough deferred bakes for one to be forgotten, then make one edit. Every later visit to a new area marks even a first, synchronous bake stale and asks for another bake. This continues after the forgotten work has settled because the global earliest forgotten frame never advances.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: permanent global fallback for forgotten IDs
- confidence: sure

## A fading child hides already visible finer tiles during another zoom-out
- where: packages/tiles/src/pyramid.ts:352 (finerHeld)
- scenario: Fully render a level-2 area, zoom out to level 1 so a replacement starts fading in, then zoom out to level 0 while the replacement is still near alpha zero. With finerLevels 2 and the level-0 bake pending, the held level-1 tile terminates the descent. The visible level-2 coverage underneath it vanishes before level 1 has faded in.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: child presence stops descent even during a fade
- confidence: sure

## Mixed-level floors can disappear under a more zoomed-out view
- where: packages/tiles/src/pyramid.ts:348 (finerHeld)
- scenario: A custom scheme supplies disjoint pinned floor tiles at levels 0 and 3. At level -1 with the default finerLevels 2, the search below the view reaches level 1 and stops because the minimum floor level is 0. A pinned level-3 tile under the view is skipped even when it is the only available stand-in for its region.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: minimum floor level bounds downward traversal
- confidence: sure

## A full byte budget blocks refreshes that add no cache entries
- where: packages/tiles/src/pyramid.ts:255 (bakeOrder)
- scenario: With fixed-size payloads, let the cache fill with the screen, its prefetched parent, and ring tiles. Dirty only the held parent or ring tile and keep the same view. room returns zero on every frame, so bakeOrder never considers refreshing that tile even after the hold has elapsed. A later zoom or pan can show its old content.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: free-space limit also gates replacement bakes
- confidence: sure

## A returning aborted prefetch jumps ahead of visible work
- where: packages/tiles/src/stream.ts:147 (pump)
- scenario: Start loading a ring tile with one load slot, pan away, then move back while cancellation is settling so that this tile is once again in the ring and a new visible tile is queued. As the abort rejection settles, unshift starts the ring tile ahead of the visible tile.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: abort retry bypasses current view ordering
- confidence: sure

## Fractional floor limits can return more tiles per side than requested
- where: packages/tiles/src/scheme.ts:155 (planeFloor)
- scenario: With tilePx 512, floorTiles 2.5, and bounds [1000, 0, 2228, 100], the span selects level 0 and fails the fit check. The unchecked fallback to level -1 still yields three columns (0, 1, and 2) and exceeds 2.5. Level -2 fits.
- evidence: read
- severity: low
- fix:
- size: function
- cause: one-step fallback assumes integer tile limit
- confidence: sure

## Zero-width views produce different on-screen results at tile edges and interiors
- where: packages/tiles/src/scheme.ts:68 (keysMeeting)
- scenario: At level 0 with 512-texel tiles, collapsing a viewport to [100, 0, 100, 100] still requests an on-screen tile. Moving it to [512, 0, 512, 100] requests none. The half-open intersection should exclude the zero-width extent in both cases, consistent with the explicit expansion of degenerate floor bounds.
- evidence: read
- severity: low
- fix:
- size: line
- cause: no empty extent guard before index rounding
- confidence: sure

## Unlimited finer stand-ins can make a zoom-out frame effectively hang
- where: packages/tiles/src/pyramid.ts:353 (finerHeld)
- scenario: Set finerLevels to Infinity, hold one tile at level 20, then zoom out or jump to a missing level-0 tile. The finest held level bounds depth, but the traversal still enumerates empty subtrees down to level 20, even if the sole held tile is elsewhere. A sparse cache can trigger roughly a trillion descendant visits per on-screen plane tile.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: depth bound without pruning unoccupied branches
- confidence: sure

## A cold cache can bake past its byte budget and retain offscreen tiles until another frame
- where: packages/tiles/src/pyramid.ts:134 (run)
- scenario: Omit bytesPerTile as in the package README, use fixed-size 1 MiB payloads with maxBytes 4 MiB, and open a view with one on-screen tile and the default one-tile ring. On an empty cache, room has no estimate and admits the whole ring. With a large bake budget and fadeMs 0, all those payloads are made and put marks every one drawn this frame, so trim cannot evict any of them. pending and fading can both be zero, leaving the excess held until the next run.
- evidence: read
- severity: medium
- fix: packages/tiles/src/cache.ts
- size: function
- cause: unbounded cold prefetch and undrawn inserts protected from trim
- confidence: sure

## Baking the top level still requests keys one level above it
- where: packages/tiles/src/pyramid.ts:251 (bakeOrder)
- scenario: Use a finite tree scheme whose level-0 parentOf returns null and whose wanted throws RangeError for unavailable levels. A level-0 view with a valid screen tile fails before any bakes, even with no ring and no prefetch room, because bakeOrder always calls wanted at level -1.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: parent prefetch assumes a coarser level exists
- confidence: sure

## Files read

packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 16 findings, files read: 5 -->
