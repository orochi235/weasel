# Findings: tiles

## TileStream enumerates every key of its fixed level with no cap, so a zoomed-out or far view hangs or throws
- where: packages/tiles/src/stream.ts:79 (TileStream.update)
- scenario: a stream at `level: 4` over `createPlaneScheme(512)` (tile side 32 units) gets a view whose box is 1e6 units a side, which happens when a map is zoomed out. `scheme.wanted(view, 4)` → `keysMeeting` builds about 1e9 keys and the update hangs or runs out of memory. A view far from the origin at a fine level throws `RangeError` from `keysMeeting` instead. The pyramid avoids both because `levelFor` caps the level with `exactLevel` and picks it from `pxPerUnit`. The stream bypasses `levelFor`, and neither `update` nor its options bound how many keys a view may want. It should refuse or clamp, for example by capping the wanted count at `maxHeld`.
- evidence: read
- severity: low
- fix: packages/tiles/src/stream.ts, packages/tiles/src/scheme.ts
- size: function
- cause: unbounded key enumeration at a fixed level
- confidence: likely

## A forgotten in-flight bake lands as fresh even though an edit met it while it was out
- where: packages/tiles/src/pyramid.ts:207 (TilePyramid.trimInFlight)
- scenario: more async bakes are out than `max(2 × workingSet, minCount)`, so `trimInFlight` drops the entries asked for longest ago, along with their `dirtiedAt`. Suppose an edit met one of those tiles before its entry was dropped. When `bake(key)` later returns that pre-edit payload, `arrive` finds no entry and stores it as `stale: false`. The pre-edit content then shows as fresh and nothing rebakes it. A dropped entry should make the arrival count as stale rather than fresh, for example by keeping a low-water dirt frame for forgotten ids.
- evidence: read
- severity: low
- size: function
- cause: dropping an in-flight entry also drops its dirt mark
- confidence: likely

## Plane tile bounds are inexact far from the origin when tilePx is not a power of two
- where: packages/tiles/src/scheme.ts:89 (createPlaneScheme boundsOf)
- scenario: `exactLevel` keeps tile *indices* below 2^50, but `boundsOf` multiplies an index by `side = tilePx / 2^z`. With `tilePx = 500` (mantissa 125, 7 bits), `k.x * s` needs up to 57 bits and rounds. Next to the `exactLevel` limit, a tile's max edge can then differ from its neighbor's min edge. `subRect` fractions and `tileMeets` against those bounds drift by an ulp, so a texel-padded dirty box can miss a neighboring tile. This happens only at the extreme depth.
- evidence: read
- severity: low
- size: line
- cause: exactLevel ignores the bit width of tilePx's mantissa
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 3 findings, files read: 5 -->
