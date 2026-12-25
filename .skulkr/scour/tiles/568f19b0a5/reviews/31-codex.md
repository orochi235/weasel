## Restarted bakes can still be marked stale after ledger overflow
- where: packages/tiles/src/bakeLedger.ts:53 (BakeLedger.ask)
- scenario: Pan across enough tiles with unfinished bakes to overflow the forgotten map, then edit and discard an in-progress bake through the tile host's restart callback. Restart removes its per-key records, but the global overflow marker makes the next ask presume that a discarded bake can still arrive. The fresh replacement is marked stale and baked again despite the explicit restart guarantee.
- evidence: read
- severity: medium
- size: function
- cause: global overflow inference overrides explicit restart
- confidence: sure

## Replacing a tile loses ownership of the new payload if freeing the old payload throws
- where: packages/tiles/src/cache.ts:92 (TileCache.put)
- scenario: A stale GPU tile is rebaked into a new payload and the release callback throws for the old payload. The old entry has already been removed, while the new payload is never installed or released. TilePyramid.run holds the new payload only in a local variable, so the caller cannot retrieve it for cleanup through the cache.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: replacement calls release before taking ownership of the new payload
- confidence: sure

## A stream update from an abort listener is overwritten by the older update
- where: packages/tiles/src/stream.ts:88 (TileStream.update)
- scenario: While updating from A to B, an A load's synchronous abort listener calls update(C), for example to react to a viewport change. The nested call installs C, but the outer call resumes and replaces the wanted ids and queue with B. When the aborted load settles the stream services B despite C being the latest request.
- evidence: read
- severity: medium
- size: function
- cause: no update generation check across synchronous abort dispatch
- confidence: sure

## Updating from the load error callback loses the retry
- where: packages/tiles/src/stream.ts:179 (TileStream.pump)
- scenario: A transient failure calls onError and the callback updates the stream with the current stationary view to retry. The failed key is still in loading when update builds the queue. The rejection handler then frees the slot and pumps without that key, leaving it unloaded until another update.
- evidence: read
- severity: medium
- size: function
- cause: failure notification precedes removal from the in-flight map
- confidence: sure

## A stale tile is reported as drawn even when its contribution is zero
- where: packages/tiles/src/pyramidPicture.ts:141 (Painter.draw)
- scenario: While a level transition starts at mix zero, an incoming bake returns a stale payload after an edit met its in-flight bake. The incoming branch adds the key to TileFrame.stale even though it contributes no draw, so the caller sees stale content reported on screen while only the outgoing picture is drawn.
- evidence: read
- severity: low
- size: line
- cause: stale reporting precedes the positive-share check
- confidence: sure

## Ahead prefetch loads the landing view's offscreen ring
- where: packages/tiles/src/stream.ts:82 (TileStream.update)
- scenario: Pass a nonoverlapping ahead view using the plane scheme's default one-tile ring. After the current screen and ring, the stream loads every key from the ahead view, including its offscreen ring. The update contract calls for the landing screen, so those extra requests consume load slots and can raise the held limit beyond the current screen, its ring, and the landing screen combined.
- evidence: read
- severity: low
- size: line
- cause: ahead keys bypass the on-screen filter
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

<!-- done: 6 findings, files read: 10 -->
