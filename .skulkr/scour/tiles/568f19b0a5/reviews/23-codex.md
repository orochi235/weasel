## Cache teardown strands the remaining tiles after a release error

- where: packages/tiles/src/cache.ts:149 (clear)
- scenario: A caller holds several textures and a release callback throws on the first. Clearing stops with the remaining textures still held and the floor still pinned. Teardown should attempt every release, clear the floor and propagate the error.
- evidence: read
- severity: low
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: cleanup stops at the first callback exception
- confidence: sure

## Computing a floor for subnormal content bounds throws

- where: packages/tiles/src/scheme.ts:149 (planeFloor)
- scenario: With 512-pixel tiles and bounds [0, 0, 1e-308, 1e-308], both level calculations overflow to Infinity. The resulting tile side is zero, and keysMeeting throws on infinite indices instead of returning floor tiles. A finite level such as 1023 can cover this box.
- evidence: read
- severity: low
- fix:
- size: function
- cause: division overflows before taking the logarithm
- confidence: sure

## The stream skips coarsening when its starting level already exceeds maxHeld

- where: packages/tiles/src/stream.ts:104 (wantedAt)
- scenario: With 100-pixel tiles, level 0, maxHeld 64, and a view [0, 0, 1000, 1000] at 1 px per unit with ring 0, the stream queues all 100 level-0 keys. Level -1 would provide 25 keys and meet the cap. The same path can materialize huge key arrays during an ordinary zoom-out in streamScene, which passes a constant pxPerUnit of 1.
- evidence: read
- severity: high
- fix: packages/tiles/src/scheme.ts
- size: design
- cause: initial zoom-based estimate is treated as an already fitting level
- confidence: sure

## A canceled load can permanently mark a returning tile as loaded

- where: packages/tiles/src/stream.ts:158 (pump)
- scenario: Update to A, pan away to abort A, and return to A before its promise settles. The streamScene loader uses an empty node list to signal cancellation. The stream caches that list as A's successful payload, so A stays empty and later updates never ask for it again. The loader and stream need to distinguish cancellation from a successful payload before deciding whether to retry.
- evidence: read
- severity: medium
- fix: packages/core/src/core/stream/streamScene.ts
- size: function
- cause: the loader and stream disagree about what a fulfilled aborted load means
- confidence: sure

## Disposing inside an abort listener can start new loads after teardown

- where: packages/tiles/src/stream.ts:86 (update)
- scenario: A loader registers an abort listener that disposes its stream when canceled. Panning away dispatches the listener synchronously. After dispose clears loading and the queue, the outer update rebuilds the queue and starts new loads on the disposed stream. Teardown should leave the stream without queued or newly started work.
- evidence: read
- severity: low
- fix:
- size: function
- cause: update resumes after a synchronous callback that can dispose the stream
- confidence: sure

## Stream disposal retains the last view's wanted keys

- where: packages/tiles/src/stream.ts:122 (dispose)
- scenario: A caller disposes a stream but keeps its controller for stats. The array of wanted keys and their ID set from the last update remain reachable for the lifetime of that controller, even though the stream can never use them again.
- evidence: read
- severity: low
- fix:
- size: line
- cause: disposal omits the wanted collections
- confidence: sure

## Inserting a tile gives it eviction protection before it is drawn

- where: packages/tiles/src/cache.ts:91 (put)
- scenario: With a one-tile byte limit, draw A in frame 1 and insert an unused prefetch B in frame 2. If frame 2 draws neither, trim protects B and releases A. If it draws A, trim retains both and stays over the limit. Only a tile actually drawn in frame 2 should be exempt from eviction.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: arrival is recorded as a draw
- confidence: sure

## Re-inserting a held payload can lose it when size measurement throws

- where: packages/tiles/src/cache.ts:89 (put)
- scenario: Put a texture under K, then put that same texture under K again with a bytesOf callback that throws on the second call. The old entry is removed without releasing the texture before the callback runs. A later clear cannot find it. A failed size measurement should leave the original entry owned by the cache.
- evidence: read
- severity: low
- fix:
- size: line
- cause: old entry is detached before the new size is known
- confidence: sure

## A full prefetch budget blocks refresh of held stand-ins

- where: packages/tiles/src/pyramid.ts:256 (bakeOrder)
- scenario: With a two-texture byte budget, no floor, ring 0, and one on-screen tile, first bake its parent at the parent's own zoom. Zoom in while the child bake is deferred and edit the parent. After the stale hold expires, the parent stands in but is never offered to the baker at this zoom. The room calculation gives zero even though replacing the parent needs no additional cache slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the room limit counts replacements against missing prefetch tiles
- confidence: sure

## Searching for sparse finer stand-ins can freeze a frame

- where: packages/tiles/src/pyramid.ts:353 (finerHeld)
- scenario: Hold a single level-14 tile, jump to a level-0 view containing it, set finerLevels to Infinity and run with no bake budget. The search descends every empty quadrant to depth 14, visiting roughly 268 million leaves for one on-screen tile. Search work should be bounded by the held candidates or their paths.
- evidence: read
- severity: high
- fix:
- size: design
- cause: the global depth limit does not prune empty subtrees
- confidence: sure

## A newly baked finer stand-in hides older detail before it fades in

- where: packages/tiles/src/pyramid.ts:352 (finerHeld)
- scenario: Hold an opaque level-2 tile and a level-1 tile in the same branch that has just arrived at alpha zero. Ask for their missing level-0 ancestor with finerLevels 2. The search visits level 1 and skips level 2, so the old detail disappears immediately. The held level-2 tile should remain visible under the fading level-1 tile until the fade completes.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: finding any held descendant ends traversal in its branch
- confidence: sure

## A shallower floor tile prevents drawing a deeper floor tile in another branch

- where: packages/tiles/src/pyramid.ts:348 (finerHeld)
- scenario: Supply disjoint floor tiles at levels 2 and 4, both held, and request a missing level-0 tile covering the deeper floor tile with finerLevels 0. The floor-only descent stops at level 2 because that is the minimum floor level. The level-4 tile is never drawn even though it is pinned to stand in.
- evidence: read
- severity: low
- fix:
- size: function
- cause: descendant traversal uses the coarsest floor level as its depth limit
- confidence: sure

## An old stale-arrival presumption can mask damage to a later bake

- where: packages/tiles/src/pyramid.ts:187 (arrive)
- scenario: After a deferred bake has been forgotten and an edit occurs, let A arrive and be marked presumed stale. Retry A and return null, then edit A while that retry is pending. Pan far enough to forget the retry, while keeping A's presumption by returning only null for the intervening bakes. Return to A and collect the pre-edit retry result. It is accepted as fresh because the earlier presumption survives, even though the second edit invalidated this result.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: assumed freshness belongs to the key rather than the bake or edit generation
- confidence: sure

## Retrying an aborted lookahead tile jumps ahead of the visible screen

- where: packages/tiles/src/stream.ts:147 (pump)
- scenario: With one load slot, start A, pan away so A is aborted, then set a third view that wants A only in its lookahead while its visible tiles are missing. When A's canceled promise rejects, settlement prepends A ahead of the current screen's queued tiles. The freed slot should start a visible tile first.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: retry bypasses the current wanted order
- confidence: sure

## Files read

packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 14 findings, files read: 5 -->
