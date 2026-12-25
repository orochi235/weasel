## Forgotten bake history makes fresh bakes stale indefinitely
- where: packages/tiles/src/bakeLedger.ts:53 (BakeLedger.ask)
- scenario: Pan over enough tiles with unfinished bakes to overflow the forgotten ledger, then edit once and pan to a never-requested tile. Its synchronous first bake is marked stale and scheduled again. This continues for new tiles even after every old bake settles, because the earliest forgotten frame is never retired. An explicit restart also clears the per-key exemption and leaves the same false stale decision.
- evidence: read
- severity: medium
- size: design
- cause: permanent global fallback for expired bake records
- confidence: sure

## A zero-weight tile is reported as drawn and protected from eviction
- where: packages/tiles/src/pyramidPicture.ts:141 (Painter.draw)
- scenario: Start a crossfade with the target tile stale but held. At mix zero, the target contributes no quad, yet its key enters the frame's stale list. At the start of a local fade, a newly arrived tile also updates its draw age before contributing any pixels.
- evidence: read
- severity: low
- size: line
- cause: draw bookkeeping precedes the positive-share check
- confidence: sure

## A pending center bake can block every other visible tile
- where: packages/tiles/src/pyramid.ts:150 (TilePyramid.run)
- scenario: Use a one-tile frame budget with an asynchronous source that returns null while the center tile loads. The next frame asks the identical center tile first and spends the entire budget on it again. Other visible tiles, including those the source can serve immediately, never get started while the center request remains outstanding.
- evidence: read
- severity: medium
- size: function
- cause: fixed bake priority ignores unanswered attempts across frames
- confidence: sure

## Stream updates from abort listeners get overwritten
- where: packages/tiles/src/stream.ts:88 (TileStream.update)
- scenario: Update from view A to B while A has a load. If that load's synchronous abort listener updates the stream to view C, the nested update installs C's queue. The older update resumes, installs B's queue, and can abort loads added by the nested update while iterating the live loading map. The stream should retain the newest view.
- evidence: read
- severity: medium
- size: function
- cause: synchronous abort callbacks can reenter an update
- confidence: sure

## Aligned tile boundaries can stop coarsening before a level that fits
- where: packages/tiles/src/pyramidLevel.ts:40 (coarsenUntil)
- scenario: With 512px plane tiles, a box [262143, 10, 262145, 20], ring 0, and an initial level of 0, each level through -9 needs two tiles. Level -10 needs one. A stream with maxHeld 1 stops at level 0 and loads two tiles even though a coarser level satisfies the documented limit. The same cutoff prevents a pyramid with room for one visible tile and its stand-in from finding that level.
- evidence: read
- severity: medium
- size: function
- cause: fixed plateau lookahead shorter than aligned grid runs
- confidence: sure

## A stale stand-in can hide a completed edit when the old level's tile is missing
- where: packages/tiles/src/pyramidPicture.ts:101 (Painter.atLevel)
- scenario: Zoom in and pan into a region whose old-level tile is absent but covered by a stale floor tile. While other target tiles are still missing, bake the edited target tile in one spot. The missing old-level tile sends painting through the ordinary tile fade, so at arrival the fresh tile contributes zero and the stale floor is still shown. With a held stale old-level tile, the adjacent branch already displays the completed edit at full weight.
- evidence: read
- severity: medium
- size: function
- cause: fresh edit bypass only checks the direct level tile
- confidence: sure

## Unwanted cached tiles can block prefetch after a pan
- where: packages/tiles/src/pyramid.ts:140 (TilePyramid.run)
- scenario: Fill the byte cache, then pan to another region whose visible tiles are already held but whose leading ring is missing. Old off-screen tiles can occupy all remaining bytes. The room calculation rejects every missing prefetch and trim leaves the old tiles in place because the cache meets its limit. Even with repeated idle frames the new ring cannot replace tiles the view left behind.
- evidence: read
- severity: medium
- fix: packages/tiles/src/cache.ts
- size: function
- cause: prefetch capacity counts evictable tiles as reserved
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

<!-- done: 7 findings, files read: 10 -->
