## A trim callback can leave the pyramid blank with no next frame requested
- where: packages/tiles/src/pyramid.ts:188 (TilePyramid.run)
- scenario: Use the clear-during-trim setup in pyramidClear.test.ts, with two old tiles filling the cache before a pan. The near tile and its parent bake before trim, so pending is computed as zero. The release callback clears the pyramid and the picture is rebuilt empty, but pending still reflects the pre-clear cache. A caller relying on pending and fading stops scheduling frames even though the visible tile is missing.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: pending computed before release callbacks can change the cache
- confidence: sure

## Re-enabling fades makes a fully visible tile fade in again
- where: packages/tiles/src/pyramidPicture.ts:146 (Painter.draw)
- scenario: Bake a visible tile at time 0 with fadeMs 100, switch to 0 at time 25, then restore 100 at time 50. The tile draws whole at time 25 and falls back to alpha 0.5 at time 50, showing its stand-in again or dimming over an empty spot. It should stay whole once shown whole. Core supplies fadeMs dynamically from layer options and reduced-motion settings. A prefetched tile first drawn whole after its short fade time elapsed can also fade again if the duration is lengthened, because tileFade returns 1 without recording completion.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: full visibility does not complete the tile's stored fade
- confidence: sure

## An over-cap stream can change tile level solely because the view scale changed
- where: packages/tiles/src/stream.ts:148 (TileStream.wantedAt)
- scenario: Use createPlaneScheme(256), stream level 0, maxHeld 8, and box [10, 10, 20, 20] with the default ring. The view wants the same nine tiles by count at level 0 and every coarser level. At pxPerUnit 1 it loads level 0. At pxPerUnit 0.5 it starts from level -1 and stays there, because the upward scan cannot promote any over-cap candidate, even on a tie. The fixed-level stream should retain level 0 when coarsening cannot reduce demand, rather than aborting or reloading those tiles on a scale change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: upward search has no fallback comparison when every level exceeds the cap
- confidence: sure

## Live drawing can hold an obsolete tile allocation indefinitely after a budget reduction
- where: packages/tiles/src/pyramid.ts:125 (TilePyramid.run)
- scenario: Fill a tiled layer's cache, then zoom past maxLevel while reducing its byte share or adding another visible tiled layer. Core's tileHost supplies maxBytes through a getter that divides the shared budget among layers. Every live frame returns before pinning the current floor or trimming the cache, so its now-unused tiles keep the old allocation throughout live drawing, even as other layers fill their new shares. Live frames should apply the current bounds to undrawn tiles and preserve the current floor.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: live return bypasses floor updates and cache trimming
- confidence: sure

## Trim can make a picture's stale list disagree with its draws
- where: packages/tiles/src/pyramid.ts:208 (TilePyramid.run)
- scenario: Keep the trim setup in pyramidClear.test.ts that pans from a full cache and triggers release. Have the release callback call dirtyAll instead of clearing or replacing a tile. The draws still reference the same held objects, so no repaint happens, and the frame contains tiles with stale true but an empty stale list even though it draws those tiles. A release that inserts a previously missing visible tile can likewise evade the identity test when none of the existing draws was replaced.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: post-trim validation checks drawn object identity alone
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
