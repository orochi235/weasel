## Clearing the cache stops at the first payload whose release throws
- where: packages/tiles/src/cache.ts:149 (TileCache.clear)
- scenario: Clear a cache holding two renderer resources when releasing the first throws → the second remains held and the floor stays pinned. Teardown should attempt to free both and reset the floor even if it reports the release error.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: cleanup aborts on callback error
- confidence: sure

## A failed size lookup can discard the tile being replaced
- where: packages/tiles/src/cache.ts:89 (TileCache.put)
- scenario: Replace a held tile with a payload whose size lookup throws, for example a resource invalidated during a renderer reset → the old usable stand-in has already been removed and released when the replacement fails. The old tile should remain until the replacement can be installed.
- evidence: read
- severity: low
- size: line
- cause: destructive replacement precedes payload validation
- confidence: sure

## Deferred bakes can lose their edit history when tracking is trimmed
- where: packages/tiles/src/pyramid.ts:173 (TilePyramid.defer)
- scenario: A bake starts and returns null, an edit intersects it, and polling it on a later frame again returns null. Pan through enough tiles to trim its record. On return, the old result is accepted fresh because the forgotten record's last poll is newer than the edit, though the work started before it. Even if trimming remembered the original start, another null on return recreates the record with no edit history and lets the old result bypass the forgotten-bake check.
- evidence: read
- severity: medium
- size: design
- cause: polling time and recreated records erase deferred-work provenance
- confidence: sure

## A forgotten bake causes unrelated fresh tiles to be baked twice indefinitely
- where: packages/tiles/src/pyramid.ts:187 (TilePyramid.arrive)
- scenario: Pan across enough deferred work to drop a record, then edit once and switch to synchronous bakes for newly visited areas → every new tile is marked stale and baked again, including far outside the edited area, because the global forgotten-frame test stays true indefinitely. Fresh work on unrelated keys should install once.
- evidence: read
- severity: medium
- size: design
- cause: permanent global fallback for trimmed request records
- confidence: sure

## A full cache prevents refreshing stale stand-ins even when replacement costs no extra space
- where: packages/tiles/src/pyramid.ts:255 (TilePyramid.bakeOrder)
- scenario: Fill the byte budget with floor, screen and optional tiles, then dirty the region and leave the view still → floor and screen recover while a held coarser stand-in and ring tiles stay stale. The extra loop stops at zero room before checking for replacements, and pending can reach zero while the visible fading tile still draws stale backing. Held replacements should remain eligible at zero free bytes.
- evidence: read
- severity: medium
- size: function
- cause: new allocations and replacements share one admission counter
- confidence: sure

## Equal tile counts at adjacent levels can block byte-budget coarsening
- where: packages/tiles/src/pyramid.ts:119 (TilePyramid.run)
- scenario: With 512-texel tiles, a level-0 view of [1000, 10, 1050, 20] spans two tiles at levels 0 and -1, but only one at -2. With no floor and room for two payloads, the planner stops at level 0 even though its screen-plus-stand-ins estimate exceeds the budget and level -2 satisfies it.
- evidence: read
- severity: medium
- size: function
- cause: assumes every coarsening step immediately reduces the count
- confidence: sure

## A distant cached descendant can make finer stand-in search explode
- where: packages/tiles/src/pyramid.ts:349 (TilePyramid.finerHeld)
- scenario: Enable the supported finerLevels: Infinity, visit a fine view, then zoom far out and pan to a coarse tile that contains none of those cached fine tiles → while the coarse bake is pending, the search descends every empty quadrant to the globally finest cached level. A 20-level gap entails roughly 4^20 branches instead of a search bounded by occupied branches.
- evidence: read
- severity: medium
- size: design
- cause: global depth bound without branch occupancy pruning
- confidence: sure

## A fading finer stand-in can hide the opaque descendant that covered it
- where: packages/tiles/src/pyramid.ts:352 (TilePyramid.finerHeld)
- scenario: Hold a fully faded grandchild, then bake its parent, and zoom out one more level while both the parent and the new target are fading or the target is missing → the planner stops at the fading parent, drops the still-held grandchild and reveals coarser content or blank space. The grandchild should continue backing the fade in its covered quadrant.
- evidence: read
- severity: medium
- size: function
- cause: stops descent at a translucent held tile
- confidence: sure

## Mixed-level floors can disappear as finer stand-ins
- where: packages/tiles/src/pyramid.ts:152 (TilePyramid.run)
- scenario: Pin a level-0 floor tile over one region and level-5 floor tiles over a separate region. View the second region at level 1 with a missing on-screen tile and the default finerLevels of 2 → traversal stops before reaching the level-5 floor because its cutoff comes from the level-0 tile elsewhere. The floor should remain available under the view regardless of the regular search limit.
- evidence: read
- severity: medium
- size: function
- cause: coarsest floor level also used as the descendant cutoff
- confidence: sure

## Empty boxes can report overlap with tiles
- where: packages/tiles/src/scheme.ts:133 (boxesMeet)
- scenario: Compare [10, 10, 10, 20] with [0, 0, 512, 512] → boxesMeet reports overlap despite zero width. keysMeeting likewise enumerates a tile for that box, but enumerates none if the zero-width axis lies exactly on a tile boundary. Zero-area queries should follow a consistent intersection rule.
- evidence: read
- severity: low
- size: function
- cause: cross-box edge tests omit empty extents
- confidence: sure

## planeFloor can exceed its accepted fractional tile limit
- where: packages/tiles/src/scheme.ts:155 (planeFloor)
- scenario: Use tilePx 512, bounds [1000, 10, 2200, 20], and floorTiles 2.5 → level 0 fails the fit check, then the untested level -1 still spans three columns. The accepted limit allows at most two whole columns, which fit at level -2.
- evidence: read
- severity: low
- size: function
- cause: single fallback only guarantees fit for integral counts
- confidence: sure

## A stream never coarsens a starting level already above its tile cap
- where: packages/tiles/src/stream.ts:105 (TileStream.wantedAt)
- scenario: Use 512-texel tiles, stream level 0, maxHeld 64, and a 4096-by-4096 world view at one device pixel per unit with the default ring → the initial level yields 100 keys and the loop never runs. Level -1 yields 36 keys and should be selected. A large view can also exhaust memory enumerating the initial level before any cap check.
- evidence: read
- severity: medium
- fix: packages/tiles/src/scheme.ts
- size: design
- cause: unbounded initial enumeration followed only by upward search
- confidence: sure

## Retried aborted loads jump ahead of higher-priority tiles in the current view
- where: packages/tiles/src/stream.ts:147 (TileStream.pump)
- scenario: A ring tile loads, a pan aborts it, and another pan wants it in the ring again while it settles. With one load slot and a visible tile queued, rejection inserts the ring tile ahead of the visible tile. The retry should take its place in the current view's visible-then-ring order.
- evidence: read
- severity: low
- size: function
- cause: retries unconditionally prepend to the queue
- confidence: sure

## Disposing a stream from an abort listener can start loads after teardown
- where: packages/tiles/src/stream.ts:86 (TileStream.update)
- scenario: A loader registers a synchronous abort listener that disposes the stream when its owner tears down. Pan away from the loading tile → dispose clears the stream, then the outer update repopulates its queue and starts new loads. Those loads can keep running after teardown without receiving an abort.
- evidence: read
- severity: medium
- size: function
- cause: synchronous abort callbacks run before update commits and resumes without checking disposal
- confidence: sure

## Disposed streams retain their last requested keys
- where: packages/tiles/src/stream.ts:126 (TileStream.dispose)
- scenario: Dispose a stream whose owner keeps the disposed handle for subsequent reads, after requesting tiles whose keys hold references to source metadata → the queue, loading map and held map are emptied, but the last view's keys and IDs stay reachable for the life of the stream.
- evidence: read
- severity: low
- size: line
- cause: retained wanted array and ID set
- confidence: sure

## Files read

packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 15 findings, files read: 5 -->
