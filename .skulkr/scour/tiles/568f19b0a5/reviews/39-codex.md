## A release during trim can clear the screen and leave no frame scheduled to refill it
- where: packages/tiles/src/pyramid.ts:188 (TilePyramid.run)
- scenario: A frame holds every requested tile and trims an old offscreen tile. Its release calls pyramid.clear(), a case the code after trim explicitly handles by rebuilding the picture. The frame returns empty draws and pending: 0 because it counted outstanding work before trim. A caller that schedules frames from pending and fading can leave the view blank until another event.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending calculated before release callbacks
- confidence: sure

## Increasing the fade duration can make a fully visible tile translucent again
- where: packages/tiles/src/pyramidPicture.ts:185 (tileFade)
- scenario: A tile arrives while fadeMs is positive and is fully faded in by the first frame that draws it, for example after a gap between frames or while it sat in the ring. With fadeMs 160 and its age 200 ms, that frame draws it at full weight and records no fade. Increase fadeMs to 400 and draw it at age 210 ms. Its weight drops to about 0.525, reviving its stand-in or making the tile translucent. It should stay fully visible, as a tile whose previous fade was recorded does.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: unrecorded completed fade
- confidence: sure

## Trimming can mark drawn tiles stale without updating the returned stale list
- where: packages/tiles/src/pyramid.ts:208 (TilePyramid.run)
- scenario: A frame draws fresh tiles, then a release during trim calls pyramid.dirtyAll() because the underlying content changed. The drawn tiles keep their identities, so the post-trim check reuses the picture and returns an empty stale list even though its draws now reference stale tiles. This also skips the painter's fresh-tile substitution if the release dirtied only a stand-in.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: post-trim validation checks identity alone
- confidence: sure

## Variable-size prefetches can be baked and immediately released on every frame
- where: packages/tiles/src/pyramid.ts:160 (TilePyramid.run)
- scenario: A pyramid holds a small encoded bitmap for the only on-screen tile, and the coarser parent encodes to 8 KiB. With a 4 KiB bound, a 1 KiB screen tile, no floor or ring, and bytesPerTile omitted for variable-size payloads, the screen tile's size prices the missing parent at 1 KiB. The parent bakes, then trim evicts it because it cannot fit and the screen tile is protected. On every subsequent frame of an animation with this tile view, the cache again estimates 1 KiB and repeats the same bake and release.
- evidence: read
- severity: medium
- fix:
- size: design
- cause: discarded prefetch size is forgotten
- confidence: sure

## Destination streaming builds a ring that it immediately discards
- where: packages/tiles/src/stream.ts:134 (TileStream.wantedAt)
- scenario: A caller passes a destination view with its usual ring setting to update. The destination needs just the on-screen keys, but listAt asks the scheme to enumerate and sort the full ring at each level it tries before filtering the result. For a plane destination contained in one tile and a 100-tile prefetch margin, this visits more than 40,000 candidates to ask for one tile, even with a small maxHeld. Destination work should depend on its on-screen tiles.
- evidence: read
- severity: low
- fix: packages/tiles/src/scheme.ts
- size: design
- cause: screen-only filtering after enumeration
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

<!-- done: 5 findings, files read: 11 -->
