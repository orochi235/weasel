## Tiles prefetched past the byte bound are evicted and rebaked over and over, and the frames keep coming while the view stands still
- where: packages/tiles/src/pyramid.ts:131 (TilePyramid.run, `room`), packages/tiles/src/pyramid.ts:225 (bakeOrder, `extra`)
- scenario: a pyramid with a finite `maxBytes` and no `bytesPerTile` (it is optional), or one whose `bytesPerTile` is smaller than what `bytesOf` really reports. `room` is then `Infinity`, or too large, so every frame queues the level above's on-screen tiles and the ring after the screen. `put` stamps a baked prefetch tile `drawnAt = frame`, so it survives that frame's `trim`. Prefetch tiles are never drawn, so on the next frame they are the oldest tiles not drawn that frame, and when the screen plus the prefetch tiles break `maxBytes`, `trim` evicts them. The frame after that, `bakeOrder` finds them missing and bakes them again. When `budget.tiles` is smaller than the number of prefetch tiles, `pending` stays above 0 on every frame, so the caller asks for frame after frame and the pyramid keeps baking and evicting the same tiles with the view standing still. What should happen: prefetch stops at the room that is really left, measured from the bytes held rather than estimated, or prefetch tiles are kept long enough to be used. Either way, a still view settles to `pending === 0`.
- evidence: read
- severity: medium
- fix: packages/tiles/src/pyramid.ts, packages/tiles/src/cache.ts
- size: function
- cause: room estimated from optional bytesPerTile, not from the cache's real bytes
- confidence: likely

## Forgetting an in-flight bake drops the stale mark it should carry when it arrives
- where: packages/tiles/src/pyramid.ts:177 (TilePyramid.trimInFlight), packages/tiles/src/pyramid.ts:165 (arrive)
- scenario: an async `bake` answers null for a tile, and an edit then meets that tile, which sets the entry's `dirtiedAt`. Before the payload arrives, the in-flight map grows past `2 * workingSet` (for example, a fast pan with many async bakes outstanding), and `trimInFlight` deletes the entry. When the old payload finally comes back, `arrive` finds no entry and stores it as fresh (`stale: false`), so content from before the edit is drawn as up to date and is never rebaked. What should happen: the edit's mark survives (keep the dirtiedAt of an entry that was dirtied, or treat an arrival with no entry as possibly stale).
- evidence: read
- severity: low
- size: function
- cause: in-flight bound drops the dirty record along with the entry
- confidence: likely

## planeFloor gives no floor for content whose bounds are a single point
- where: packages/tiles/src/scheme.ts:147 (planeFloor)
- scenario: `bounds` of zero width and zero height (one dot, or a lone item with no extent) → `span` is 0, so it returns `[]` before reaching the code that widens a side of no length. The pyramid then has no floor to fall back on, and once the view is more than `standInLevels` from the nearest held tile, a missing tile has nothing behind it. A line, which has one side of no length, does get a floor, so the two cases are handled differently. What should happen: a point is widened the same way and gets a tile level, as a line does.
- evidence: read
- severity: low
- size: line
- cause: span-0 early return ahead of the widening code meant for sides of no length
- confidence: sure

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 3 findings, files read: 5 -->
