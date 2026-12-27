## Unfinished bake bookkeeping grows with every abandoned region
- where: packages/tiles/src/bakeLedger.ts:68 (trim)
- scenario: An asynchronous baker returns null while its data loads. Pan across new regions without revisiting the old ones. Trimming moves each old tile ID into forgotten, where it stays indefinitely unless that particular ID is requested again or the baker explicitly cancels it. Completion while offscreen gives the baker no way to report that it finished. Even clearing the pyramid retains every record.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: design
- cause: no completion path for abandoned bakes
- confidence: sure

## Returning to a forgotten bake treats distant edits as tile damage
- where: packages/tiles/src/bakeLedger.ts:45 (ask)
- scenario: An async tile is trimmed from the polling set while loading. Edit a distant region, then return to the tile after its payload is ready. Its unchanged payload is treated as stale and queued for another bake. The same edit leaves the tile fresh if it is still in the polling set.
- evidence: read
- severity: low
- size: design
- cause: forgotten records discard spatial damage tracking
- confidence: sure

## A replacement can return a tile its release callback already freed
- where: packages/tiles/src/cache.ts:100 (put)
- scenario: A cache release callback clears the cache on renderer teardown. While replacing A with B, releasing A starts the teardown and clears and releases B. The outer put returns B as the held tile even though get returns undefined and B's payload has been freed.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: design
- cause: fallback to a removed tile after reentrant release
- confidence: sure

## Trimming can evict a tile pinned during a release callback
- where: packages/tiles/src/cache.ts:148 (trim)
- scenario: A cache is over budget by two tiles. The first eviction's release callback pins a remaining candidate as floor. The outer trim still evicts it using the previously filtered candidate list, so the new floor loses its payload.
- evidence: read
- severity: low
- size: line
- cause: eviction eligibility checked only before callbacks
- confidence: sure

## Pinned tiles on screen are counted twice when choosing the level
- where: packages/tiles/src/pyramidLevel.ts:68 (levelUnderBytes)
- scenario: With 512-pixel tiles, a 1024-by-1024 view at level 0 has four tiles. Pin those four as the floor and set the byte budget to eight payloads. The screen and floor together use four distinct payloads, yet the estimate charges twelve and lowers the view to level -1 even though the sharp view fits with four payloads to spare.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: design
- cause: floor count has no key overlap information
- confidence: sure

## A large optional payload can be baked and immediately evicted on every frame
- where: packages/tiles/src/pyramid.ts:157 (full)
- scenario: With variable-size payloads, a 1 MB screen tile and a 1 MB parent fit in a 4 MB cache. The next ring tile takes 4 MB. The held mean predicts that it fits, so each run bakes it, trim evicts it along with any optional payloads necessary, and a later run estimates from the small surviving tiles again. A renderer drawing continuously can repeatedly pay the full bake cost for a tile it never retains.
- evidence: read
- severity: medium
- fix: packages/tiles/src/cache.ts
- size: design
- cause: admission forgets the measured size of rejected payloads
- confidence: sure

## Bookkeeping still reports failed loads as wanted but omits them from waiting
- where: packages/tiles/src/stream.ts:56 (waiting)
- scenario: The only wanted tile fails with a network error. In onChange the tile is absent, inFlight is zero, and waiting is also zero, although the current view still wants the tile and it is neither held nor loading. A status reader using the documented counts reports completion without the tile.
- evidence: read
- severity: low
- size: function
- cause: queue length excludes keys deferred until the next update
- confidence: sure

## The stream can stop before the configured level even when that level fits
- where: packages/tiles/src/stream.ts:129 (wantedAt)
- scenario: Use 256-pixel plane tiles, configured level 1, maxHeld 1, and a view with box [300, 300, 340, 340], pxPerUnit 1 and ring 0.25. The requested level 1 wants one tile. The first level checked, level 0, wants four because its padded box crosses x=256 and y=256. The stream coarsens to -1, then stops at the level 0 failure without checking level 1.
- evidence: read
- severity: medium
- size: function
- cause: promotion assumes wanted counts are monotone across levels
- confidence: sure

## Fling destinations are coarsened using a ring the stream never loads
- where: packages/tiles/src/stream.ts:86 (update)
- scenario: A stream configured for level 1 and maxHeld 4 receives a distant fling destination whose view fits inside one tile at level 1 and has pxPerUnit 1. Its default ring makes wantedAt reject promotion from level 0, though the stream only asks for its one visible tile. It fetches a coarser tile than the destination could prime and may need a new load when the fling arrives with the ring disabled.
- evidence: read
- severity: low
- size: function
- cause: ahead selection counts discarded ring tiles
- confidence: sure

## Disposing from the settled-count callback can recurse until the stack overflows
- where: packages/tiles/src/stream.ts:139 (dispose)
- scenario: An onChange subscriber closes the stream when count, waiting and inFlight reach zero, such as a one-shot load left empty after an error. dispose emits onChange with all three still zero. The subscriber calls dispose again and each invocation emits again until the stack overflows.
- evidence: read
- severity: medium
- size: line
- cause: disposal has no repeat-call guard
- confidence: sure

## A throwing release can leave a known-obsolete bake installed as fresh
- where: packages/tiles/src/pyramid.ts:207 (arrive)
- scenario: A stale tile is being replaced and its bake callback invalidates the same region before returning a payload based on the earlier content. put installs that payload as fresh, then releasing the old payload throws. arrive exits before consulting the bake ledger. If the caller catches the frame error and retries, needs sees a fresh entry and the edit stays missing.
- evidence: read
- severity: medium
- fix: packages/tiles/src/cache.ts
- size: function
- cause: dirty-on-arrival state applied after a throwing callback
- confidence: sure

## An unfinished first bake can starve every other tile under a one-tile budget
- where: packages/tiles/src/pyramid.ts:163 (run)
- scenario: An async baker uses null for an outstanding request. With a one-tile frame budget, the first missing floor tile starts loading and every subsequent frame polls it. Other floor and visible requests cannot even start until it resolves, so a slow floor request can leave the view blank while the visible tiles could have loaded in parallel.
- evidence: read
- severity: medium
- fix: packages/tiles/src/bakeLedger.ts
- size: design
- cause: each frame starts with the same unfinished key
- confidence: sure

## Prefetch can stall after the final pan frame despite having evictable bytes
- where: packages/tiles/src/pyramidReclaim.ts:45 (reclaimableBytes)
- scenario: Pan between two previously loaded views with a full cache, no fade, and the destination's visible tiles already held. Unrelated tiles drawn in the previous frame would fit the new ring if evicted, but get no credit until another frame. No missing prefetch is queued, trim sees no byte excess, and pending and fading are both zero. A frame-driven caller that stops there never gets the new prefetch.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: previous-frame exclusion creates work with no follow-up signal
- confidence: sure

## A level fade can bring an older version of edited content back on screen
- where: packages/tiles/src/pyramid.ts:181 (run)
- scenario: Cache two zoom levels, edit the content, and let the current level finish rebaking. Zoom to the other cached level while its rebakes are paused or still pending. The fade treats the dirty target tiles as ready because they exist. Their older content fades over the already-correct picture and remains until the target bakes finish.
- evidence: read
- severity: medium
- fix: packages/tiles/src/levelFade.ts, packages/tiles/src/pyramidPicture.ts
- size: function
- cause: readiness uses presence without checking freshness
- confidence: sure

## A collapsed plane view can request a ring despite showing no tiles
- where: packages/tiles/src/scheme.ts:124 (wanted)
- scenario: A viewport shrinks to zero width during a pane collapse. For a box [100, 100, 100, 400], shownCount returns zero and the visible list is empty, but padding the box by the default ring creates a positive area. A pyramid or stream consequently bakes or loads several tiles for a viewport with no visible area.
- evidence: read
- severity: low
- size: line
- cause: prefetch expansion precedes empty-viewport rejection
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

<!-- done: 15 findings, files read: 11 -->
