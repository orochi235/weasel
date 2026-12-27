## Exceptions in asynchronous stream callbacks become unhandled rejections
- where: packages/tiles/src/stream.ts:208 (TileStream.pump)
- scenario: A load resolves after disposal and the supplied release callback throws while freeing it. The exception rejects the discarded promise returned by then, producing an unhandled rejection. The caller that disposed the stream has already returned and cannot catch it. The same path exists if trimming a newly loaded tile throws. The stream needs an observable error path for asynchronous cleanup.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: discarded promise from settlement handlers
- confidence: sure

## The pyramid reports no pending work when a trim callback clears the completed frame
- where: packages/tiles/src/pyramid.ts:188 (TilePyramid.run)
- scenario: Use the release-clears-pyramid sequence in pyramidClear.test.ts with maxBytes raised from 2 to 3. The far view holds two unit-sized tiles. On the pan, one old tile is reclaimable, so the near view can bake both its screen tile and its parent. The fourth tile triggers trim, whose release clears the cache. The rebuilt picture is empty, but pending remains zero because it was computed when the near tiles were still held and no prefetch was refused. A caller driving frames from pending stops with the view empty.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending sampled before reentrant trim
- confidence: sure

## An edit during trim leaves the returned stale list out of sync with the draws
- where: packages/tiles/src/pyramid.ts:208 (TilePyramid.run)
- scenario: Adapt the release-during-trim callback in pyramidClear.test.ts to call dirty on the new screen tile instead of clearing. The draw still references the same HeldTile, so the identity check skips repainting even though the tile was marked stale. The returned stale array omits a tile the frame draws stale. The pre-trim pending count can also omit the rebake.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: picture validation only checks replacements
- confidence: sure

## Increasing the fade duration can make an opaque tile fade in again
- where: packages/tiles/src/pyramidPicture.ts:185 (tileFade)
- scenario: Bake a visible tile with fadeMs zero, then change fadeMs to 160 ms within the next few frames. The tile host reads that setting from live layer options. A tile that drew at full strength while fading was disabled has no fade record. The new duration makes its alpha fall to its age divided by 160, so it briefly exposes a stand-in or goes translucent. A completed tile should stay opaque.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full opacity is not recorded on the no-fade path
- confidence: sure

## A bake payload is leaked if the pyramid cannot size it
- where: packages/tiles/src/pyramid.ts:229 (TilePyramid.arrive)
- scenario: A bake returns a newly allocated payload, and bytesOf throws as in the cache sizing failure covered by cache.test.ts. The old entry stays held, but the newly baked payload is neither installed nor released. The run throws without giving the caller the payload, so a caller following the bake and release ownership pattern can leak the allocation.
- evidence: read
- severity: medium
- fix: packages/tiles/src/cache.ts
- size: function
- cause: no payload ownership recovery before cache installation
- confidence: sure

## A same-payload put loses the tile's current-frame eviction protection
- where: packages/tiles/src/cache.ts:103 (TileCache.put)
- scenario: Mark an entry drawn in the current frame, as cache.test.ts does, and put the same payload at the same key in that frame, a supported put operation also covered by cache.test.ts. The new entry is stamped frame minus one even though that payload was just drawn. Under byte pressure trim can free the payload before the frame using it is submitted.
- evidence: read
- severity: low
- fix:
- size: line
- cause: replacement resets draw stamp even for the same payload
- confidence: sure

## A level fade suppresses the independent fades of stand-ins
- where: packages/tiles/src/pyramidPicture.ts:146 (Painter.draw)
- scenario: While showing level 1, bake a fine tile in area B that is still fading. Start a level-1 to level-0 fade with the view over area A, then pan into B before its level-0 tile arrives. The destination picture uses the partially faded level-1 tile as a stand-in, but gives it full opacity within that picture because it was born before the level-0 transition. Only tiles of the destination level that arrived by the transition are meant to skip their individual fades.
- evidence: read
- severity: low
- fix:
- size: function
- cause: destination arrival cutoff applied to every payload level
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

<!-- done: 7 findings, files read: 11 -->
