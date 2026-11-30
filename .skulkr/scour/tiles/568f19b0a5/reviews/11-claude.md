# Findings: tiles

## TileStream's held bound grows with the view, so zooming a streamed view out loads and holds every cell it spans
- where: packages/tiles/src/stream.ts:139 (trim), packages/tiles/src/stream.ts:76 (update)
- scenario: `streamScene` builds a stream at fixed `level: 0` and `pxPerUnit: 1`, `maxHeld: 64`. The user zooms out 50× over a large document, so the view box spans thousands of cells at level 0. `update` wants every one of them, `pump` loads them all four at a time, and `trim` uses `max(maxHeld, wanted.length)`, so all of them stay held. `keysMeeting` also allocates the whole list on every update. The stream should cap what one view can ask for. Instead its memory bound and its "load only what is near" contract fail exactly when the view covers the most ground. Zooming far out over a world-sized source loads the whole source and can hang on the key list.
- evidence: read (stream.ts trim/update; core/src/core/stream/streamScene.ts:88–129 passes a fixed level and the raw view box)
- severity: medium
- fix: packages/tiles/src/stream.ts, packages/tiles/README.md
- size: design
- cause: bound defined as at least the wanted count, with no cap on wanted
- confidence: likely

## `standInLevels: Infinity` hangs `run`, and `finerLevels: Infinity` overflows the stack
- where: packages/tiles/src/pyramid.ts:268 (ancestorHeld), packages/tiles/src/pyramid.ts:278 (finerHeld)
- scenario: a pyramid on the plane scheme gets `standInLevels: Infinity` ("search every level"), and a tile on screen has no held ancestor. `ancestorHeld` keeps going while `i < levels` is true. The plane scheme's `parentOf` never returns null, so the loop runs forever. `finerLevels: Infinity` recurses through `childrenOf` with `levels - 1` still at Infinity until the stack overflows. Either option should be clamped, or rejected with a `RangeError` as other options are.
- evidence: read
- severity: low
- size: line
- cause: unbounded option over a scheme with no top
- confidence: sure

## A deferred bake that `trimInFlight` dropped arrives as fresh even if an edit met it in between
- where: packages/tiles/src/pyramid.ts:175 (trimInFlight), packages/tiles/src/pyramid.ts:161 (arrive)
- scenario: the user pans a long way while bakes are out, so more than `max(2·workingSet, 128)` keys answered null and were never asked again. `trimInFlight` drops the oldest entries. An edit then meets one of those keys, but `dirty` no longer sees it. When the view returns, `bake(key)` hands back the payload that started before the edit. `arrive` finds no in-flight entry and stores it as not stale, so the old content shows until some later edit. A caller whose bake drops its own jobs on damage avoids this (core's `tileHost` calls `bakes.damaged`). The pyramid's own guarantee still fails silently for any other caller.
- evidence: read
- severity: low
- size: function
- cause: edit tracking forgotten along with the in-flight entry
- confidence: likely

## Files read
packages/tiles/src/cache.ts
packages/tiles/src/index.ts
packages/tiles/src/pyramid.ts
packages/tiles/src/scheme.ts
packages/tiles/src/stream.ts

<!-- done: 3 findings, files read: 5 -->
