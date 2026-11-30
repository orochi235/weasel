# Findings: tiles

## The bake order spends `room` on level-above tiles already held, so a tight byte bound never prefetches the ring
- where: packages/tiles/src/pyramid.ts:233 (bakeOrder)
- scenario: Take `bytesPerTile` set and `maxBytes` leaving a `room` of 8, with 12 tiles at `level - 1`, all already held as stand-ins. `extra.slice(0, room)` takes the first 8 entries of `[...levelAbove, ...ring]`. All 8 are level-above tiles, and `take` skips each one because it is held. Not one ring tile is offered, so the ring is never baked ahead of a pan, though bytes are free. The level-above tiles are the stand-ins that `2 * n` in `room` already reserves, so they are counted twice. `room` should cap only the tiles actually added to `out`, or the level-above tiles should not count against it.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts
- size: function
- cause: slice applied before the held filter
- confidence: likely

## A bake that answers null still uses up a slot of `budget.tiles`, so async bakes serialize to `tiles` at a time
- where: packages/tiles/src/pyramid.ts:142 (run)
- scenario: An async baker answers null until its worker finishes, and `budget.tiles` is 4. Each frame the four nearest missing keys head `order`. Each bake(key) answers null, `baked` reaches 4, and the loop breaks. Keys 5 and on are never asked for until one of the first four arrives, so a screen of 40 tiles bakes 4 at a time. The doc says `tiles` "caps the GPU work the clock cannot see", but a null answer for a bake already in flight did no work. The fix is to skip keys already in `inFlight` when counting the cap, or not count a repeat null.
- evidence: read
- severity: low
- size: line
- cause: null answers counted as baked work
- confidence: likely

## `trimInFlight` throws away an in-flight bake's edit mark, so a payload baked before an edit arrives as fresh and is never rebaked
- where: packages/tiles/src/pyramid.ts:194 (trimInFlight)
- scenario: A bake answers null and its tile leaves the screen. An edit then meets the tile, which sets the entry's `dirtiedAt`. Later views ask for more than `max(2 * workingSet, 128)` other bakes, and the old entry is dropped because it has the oldest `askedAt`. When the view comes back, `bake(key)` returns the payload it finished earlier, from before the edit. `arrive` finds no entry and stores the tile as not stale, so outdated content is drawn as current until another edit meets it. Dropping the entry should instead keep the edit mark, for example as a key set of "dirty since asked", or the cache should treat a payload arriving with no entry as possibly stale.
- evidence: read
- severity: low
- size: function
- cause: edit mark stored only in a bounded map
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 3 findings, files read: 5 -->
