## Replacing a tile drops its protection from a second trim in the same frame
- where: packages/tiles/src/cache.ts:103 (TileCache.put)
- scenario: A caller marks a tile drawn in frame 10 and rebakes it in frame 10, or puts a replacement from a release callback between two trims. The replacement inherits the original arrival and fade but is stamped as drawn in frame 9. A trim under byte pressure can now evict that tile even though its spot was drawn in frame 10 and the cache promises to keep drawn tiles.
- evidence: read
- severity: low
- size: line
- cause: replacement resets draw stamp
- confidence: sure

## A trim that clears the pyramid can leave an empty frame with no request to redraw
- where: packages/tiles/src/pyramid.ts:188 (TilePyramid.run)
- scenario: Use the existing pyramidClear.test.ts scenario where the release of an old tile during trim calls pyramid.clear(). The near view has finished baking before trim starts, so pending is computed as zero. Trim empties the cache, the picture is rebuilt empty, and with fadeMs zero the returned frame asks for no follow-up even though the on-screen tile and its stand-in are now missing.
- evidence: read
- severity: medium
- size: function
- cause: pending measured before release callbacks
- confidence: sure

## Changing fade duration can make a fully visible tile disappear again
- where: packages/tiles/src/pyramidPicture.ts:146 (Painter.draw)
- scenario: On an already shown level, pan to a new tile while fadeMs is 0. It arrives and is drawn at full alpha. Turn fadeMs to 160 ten milliseconds later, keeping the view still. The tile falls to alpha 0.0625 because it was never marked as having finished fading. Core's createLayerTiles reads fadeMs from live layer options each frame, so changing this setting can visibly fade in already visible content.
- evidence: read
- severity: medium
- size: function
- cause: immediate completion leaves no fade state
- confidence: sure

## A tile installed by a trim release can be absent from the returned picture
- where: packages/tiles/src/pyramid.ts:208 (TilePyramid.run)
- scenario: Start with an old view filling the byte budget. Pan to a view with two on-screen tiles, allow one bake, and arrange for release of an old payload during trim to put the second on-screen tile in the cache. With fadeMs zero, the second tile should appear immediately. The first tile's existing draw is still valid, so the check skips repainting and the second spot remains empty in the returned frame.
- evidence: read
- severity: low
- size: function
- cause: picture validation checks removals but misses additions
- confidence: sure

## A full zero-byte cache refuses zero-byte prefetches
- where: packages/tiles/src/pyramid.ts:246 (TilePyramid.room)
- scenario: Use an empty Uint8Array for a tile with no encoded content, price it with bytesOf(payload) = payload.byteLength, and set maxBytes to 0 to retain only empty payloads. Start a frame with the empty on-screen tile held and its parent or ring still missing. The room calculation divides zero available bytes by a zero mean tile size and returns NaN. No prefetch is attempted, even though the runtime fullness check would allow empty tiles and they fit the bound.
- evidence: read
- severity: low
- size: line
- cause: zero-sized payload estimate divides zero by zero
- confidence: sure

## A stream can throw at the starting level even when a coarser one fits
- where: packages/tiles/src/stream.ts:130 (TileStream.wantedAt)
- scenario: Implement a scheme for fixed-width tile addresses whose wanted throws RangeError when addresses at the requested level do not fit. Omit the optional shownCount and use levelFor to choose by magnification. A view over an address just past the limit at the configured level can still be covered by valid addresses one level coarser. The first list call throws before the coarsening scan, although the stream describes falling back for keys it cannot name. With shownCount that also throws, the null count is converted to zero and the same starting level is listed.
- evidence: read
- severity: low
- size: function
- cause: unavailable starting level is not searched past
- confidence: sure

## An edit inside one bake bypasses the quiet period for the next queued rebake
- where: packages/tiles/src/pyramid.ts:167 (TilePyramid.run)
- scenario: Two held tiles have been stale long enough to join the bake order. While baking the first, the callback calls dirty with a box meeting only the second. With budget remaining, run still rebakes the second in that same frame. The same edit just before order construction would put the second tile in waiting, as needs requires its damage to hold still for a frame.
- evidence: read
- severity: low
- size: function
- cause: execution uses stale eligibility from the bake order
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
