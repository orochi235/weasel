## A throwing release interrupts cache teardown
- where: packages/tiles/src/cache.ts:148 (TileCache.clear)
- scenario: Clear a cache holding A and B when release(A) throws. A is removed, but B remains held and the floor stays pinned. Clear should attempt to release every tile and reset the floor even when a release fails.
- evidence: read
- severity: low
- fix:
- size: function
- cause: teardown exits on the first callback failure
- confidence: sure

## The byte-budget search stops at a plateau even when a lower level fits
- where: packages/tiles/src/pyramid.ts:119 (TilePyramid.run)
- scenario: With 512px tiles, level 1, box [500, 0, 520, 10], no ring or floor, and room for three payloads, levels 1 and 0 each show two tiles because both have an edge at x=512. Level -1 shows one and fits the two-payload screen and stand-in allowance. The search stops at level 1 and exceeds its own allowance.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: equal tile counts treated as the end of coarsening
- confidence: sure

## Stale prefetched tiles are skipped when the cache has no room
- where: packages/tiles/src/pyramid.ts:253 (TilePyramid.bakeOrder)
- scenario: Hold a parent tile, zoom into its child, and dirty the content while the child bake is deferred. With a two-tile byte budget and one tile on screen, extra room is zero. The stale parent can still be drawn as the child's stand-in, but the extra loop exits before it can schedule a replacement, even though replacement takes no additional cache slot.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the capacity check charges stale replacements against missing-tile room
- confidence: sure

## A newly arrived finer stand-in hides its fully faded descendants
- where: packages/tiles/src/pyramid.ts:352 (TilePyramid.finerHeld)
- scenario: With finerLevels at least 3, hold a fully faded level-2 tile, then bake its level-1 parent. Ask for level 0 while level 1 has alpha zero and level 0 is missing. The walk emits the transparent level-1 tile and skips its level-2 descendant, so the previously visible detail disappears while level 1 fades in.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the child walk stops at any held tile regardless of opacity
- confidence: sure

## Deeper pinned tiles are missed on a mixed-level floor
- where: packages/tiles/src/pyramid.ts:348 (TilePyramid.finerHeld)
- scenario: Pin a level-0 tile on one branch and a level-3 tile on another. At level -1 with finerLevels set to 0 and on-screen bakes deferred, the walk can reach level 0 but stops there on the branch with the level-3 floor tile. That pinned tile should still stand in for the missing screen tile.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the deeper search uses the minimum floor level as its stopping depth
- confidence: sure

## One forgotten bake makes unrelated synchronous arrivals stale indefinitely
- where: packages/tiles/src/pyramid.ts:187 (TilePyramid.arrive)
- scenario: Pan while enough deferred bakes are outstanding to forget an old request, edit once, and let all old work finish. Pan to a new region and synchronously bake a key that has never been requested before. Its new payload is marked stale and needs another bake. The same penalty applies to subsequently visited keys because forgottenAt only ever decreases.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: a permanent global watermark substitutes for per-request identity
- confidence: sure

## A zero-width query changes from one tile to none at a grid edge
- where: packages/tiles/src/scheme.ts:66 (createPlaneScheme.keysMeeting)
- scenario: At level 0 with 512px tiles, [100, 0, 100, 200] returns a tile, while [512, 0, 512, 200] returns none. The half-open enumeration handles empty intervals inconsistently. The floor helper explicitly expands zero-length sides because they are supposed to meet no tile.
- evidence: read
- severity: low
- fix:
- size: function
- cause: index rounding runs before empty-extent handling
- confidence: sure

## Extreme finite zoom collapses otherwise representable plane tiles
- where: packages/tiles/src/scheme.ts:64 (createPlaneScheme)
- scenario: Use a 512px scheme and a box from the origin to 2 ** -1015 on both axes with pxPerUnit set to Number.MAX_VALUE. The selected level is 1024 and the exact index cap allows it. The mathematical tile side is 2 ** -1015, but evaluating 2 ** 1024 makes the side zero and keysMeeting throws on the upper index.
- evidence: read
- severity: low
- fix:
- size: function
- cause: the scale overflows before division even when the side is representable
- confidence: sure

## The stream accepts an over-cap starting level without trying coarser levels
- where: packages/tiles/src/stream.ts:105 (TileStream.wantedAt)
- scenario: Use 512px tiles, level 0, maxHeld 4, and a ring-free [0, 0, 2048, 2048] view at pxPerUnit 1. The initial level is 0, so all 16 keys are queued without checking the cap. Level -1 needs four keys and should be selected. The scene stream supplies a constant pxPerUnit of 1, so zooming out reaches this path.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: the cap is checked only when probing finer levels
- confidence: sure

## The byte-budget search materializes all keys before checking the budget
- where: packages/tiles/src/pyramid.ts:110 (TilePyramid.run)
- scenario: Give the pyramid a plane view with a million world units on each side, pxPerUnit 1, and a byte budget for 128 tiles. The first candidate creates and sorts about 3.8 million on-screen keys before the code can coarsen. A caller with a more extreme view can exhaust memory before reaching a level that fits.
- evidence: read
- severity: medium
- fix: packages/tiles/src/scheme.ts
- size: design
- cause: candidate size is known only after full enumeration
- confidence: sure

## Disposing from an abort listener can start new loads on a disposed stream
- where: packages/tiles/src/stream.ts:86 (TileStream.update)
- scenario: Start loading A with a loader that disposes the stream in its abort listener, then update to disjoint B. Abort dispatches the listener synchronously. After dispose returns, the outer update installs B's queue and starts loads anyway, potentially leaving work running with no later update able to cancel it.
- evidence: read
- severity: low
- fix:
- size: function
- cause: update resumes after a reentrant callback without checking disposal
- confidence: sure

## A returned abort retry jumps ahead of nearer tiles
- where: packages/tiles/src/stream.ts:147 (TileStream.pump)
- scenario: With one load slot, start A, move away to abort it, then update to a view with B nearest and A in its ring while A is settling. The update queues B and skips the still-loading A. When A rejects, it is put at the front and starts again before B, reversing current-view priority.
- evidence: read
- severity: low
- fix:
- size: function
- cause: abort retries are prepended without consulting current wanted order
- confidence: sure

## Disposed streams retain the last view's keys
- where: packages/tiles/src/stream.ts:122 (TileStream.dispose)
- scenario: Keep a disposed stream in an application controller after showing a large view. Its held map, loading map and queue are cleared, but wanted and wantedIds keep every last-view key and ID for the life of the controller.
- evidence: read
- severity: low
- fix:
- size: line
- cause: disposal omits both wanted collections
- confidence: sure

## A sizing failure discards the existing cached tile
- where: packages/tiles/src/cache.ts:89 (TileCache.put)
- scenario: Replace a valid cached texture with a payload whose bytesOf callback throws. The old texture has already been released before sizing the replacement, so the failure leaves no tile to draw. Measuring the new payload before dropping the existing tile would preserve the fallback.
- evidence: read
- severity: low
- fix:
- size: line
- cause: replacement releases the old payload before the new one is sized
- confidence: sure

## Files read

packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 14 findings, files read: 5 -->
