## Restarting a bake can still mark its new payload stale
- where: packages/tiles/src/bakeLedger.ts:70 (BakeLedger.restart)
- scenario: Pan through enough slow bakes to overflow both ledger bounds, edit content, then cancel and explicitly restart a bake. Its next ask falls into the global forgotten-bake heuristic and marks the new payload stale, even though restart promises that this bake starts after all prior edits.
- evidence: read
- severity: low
- fix:
- size: design
- cause: restart drops per-key state without overriding the global fallback
- confidence: sure

## A throwing replacement release leaves the new tile payload unowned
- where: packages/tiles/src/cache.ts:88 (TileCache.put)
- scenario: A rebake produces a new payload, and the cache's release callback throws while disposing of the old one. The old entry has already been deleted, and the new payload never enters the cache or reaches its release callback. A later clear cannot free it.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: replacement ownership transfer happens after a fallible callback
- confidence: sure

## A zero-weight fade destination can appear in the stale list
- where: packages/tiles/src/pyramidPicture.ts:139 (Painter.draw)
- scenario: During a level switch, the last needed destination bake arrives stale because of an edit during its bake. The switch starts at mix zero. The painter records that tile as stale even though it emits no quad for it, while TileFrame.stale promises stale tiles drawn on screen.
- evidence: read
- severity: low
- fix:
- size: function
- cause: stale bookkeeping runs before the positive-share check
- confidence: sure

## Distinct area-and-payload pairs can collapse into one quad
- where: packages/tiles/src/pyramidPicture.ts:150 (Painter.draw)
- scenario: In a custom scheme whose unique IDs contain spaces, a fade emits area `west upper` with ancestor `sheet` and area `west` with ancestor `upper sheet`. Both quad keys become `west upper sheet`. The painter adds the second area's weight to the first quad and omits the second area.
- evidence: read
- severity: low
- fix:
- size: function
- cause: ambiguous concatenation of two unrestricted IDs
- confidence: sure

## A flight destination also queues its offscreen ring
- where: packages/tiles/src/stream.ts:82 (TileStream.update)
- scenario: Update a stream with a current plane view and a distant, single-tile flight destination at the same level. With the default ring the destination adds nine requested tiles instead of the one visible tile described by update, using load slots and increasing the effective retention bound.
- evidence: read
- severity: low
- fix:
- size: line
- cause: destination path includes ring entries
- confidence: sure

## An abort-triggered update can be overwritten by the older view
- where: packages/tiles/src/stream.ts:88 (TileStream.update)
- scenario: A load's abort listener immediately updates the stream to a new view, as an adapter can do when cancellation synchronously changes application state. The nested update installs its wanted keys. When it returns, the outer update replaces them with its older keys, queues obsolete loads and can stamp them with the newer update counter.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: update commits after invoking synchronous abort listeners without checking its generation
- confidence: sure

## The stream gives up before a coarser level can meet its tile cap
- where: packages/tiles/src/pyramidLevel.ts:42 (coarsenUntil)
- scenario: A plane stream at level 0 with maxHeld 9 and the default ring views [524287, 100, 524289, 102] at one pixel per unit. At levels 0 through -10 the viewport straddles the x tile boundary, yielding 12 tiles with the ring. At -11 it fits one tile and its eight neighbors. The search stops after eight equal counts and keeps 12 at level 0, although the stream promises the finest coarser level that fits.
- evidence: read
- severity: low
- fix: packages/tiles/src/stream.ts
- size: design
- cause: fixed plateau limit conflicts with the stream's level-selection contract
- confidence: sure

## A full cache can suppress prefetch indefinitely after a pan
- where: packages/tiles/src/pyramid.ts:139 (TilePyramid.run)
- scenario: A one-tile viewport with no floor has a byte budget of four payloads. After moving through several tiles, the cache is full with the current tile and three old payloads outside the new ring and parent coverage. The room calculation yields zero, so neither the new ring nor the new parent can replace those old tiles. Trimming leaves the old payloads in place because the cache is already within budget, and subsequent frames repeat the same decision.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: prefetch budgets only unused bytes and trim only reclaims excess bytes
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

<!-- done: 8 findings, files read: 10 -->
