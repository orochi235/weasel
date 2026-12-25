# tiles: saturation

Repeated blind reviews of the area `tiles` (10 files, 778 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D48 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.21. `skulkr scour report tiles` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.22 |    $0.11 |     0.3 |
|   2 | claude |        2 |   2 |        4 |   4 |   0 |        7.0 |    3.0 |    60.0% | $1.11 |    $0.33 |     3.1 |
|   3 | claude |        2 |   1 |        5 |   4 |   1 |        7.0 |    2.0 |    53.3% | $0.54 |    $0.37 |     2.1 |
|   4 | claude |        3 |   2 |        7 |   6 |   0 |       18.3 |   11.3 |    58.8% | $0.74 |    $0.37 |     2.8 |
|   5 | claude |        3 |   2 |        9 |   8 |   0 |       31.4 |   22.4 |    62.2% | $0.63 |    $0.36 |     2.4 |
|   6 | claude |        3 |   1 |       10 |   8 |   1 |       21.7 |   11.7 |    50.8% | $0.54 |    $0.38 |     2.1 |
|   7 | claude |        2 |   0 |       10 |   6 |   3 |       15.1 |    5.1 |    30.3% | $0.56 |    $0.43 |     2.1 |
|   8 | claude |        1 |   0 |       10 |   6 |   3 |       15.3 |    5.3 |    29.2% | $0.80 |    $0.51 |     2.9 |
|   9 | claude |        5 |   2 |       12 |   8 |   1 |       24.4 |   12.4 |    33.7% | $0.90 |    $0.50 |     3.4 |
|  10 | claude |        2 |   0 |       12 |   8 |   0 |       37.2 |   25.2 |    31.0% | $0.79 |    $0.57 |     3.1 |
|  11 | claude |        3 |   0 |       12 |   7 |   1 |       21.5 |    9.5 |    24.3% | $0.96 |    $0.65 |     3.8 |
|  12 | claude |        2 |   1 |       13 |   8 |   1 |       25.8 |   12.8 |    26.1% | $0.85 |    $0.66 |     2.9 |
|  13 | claude |        2 |   1 |       14 |   9 |   1 |       30.6 |   16.6 |    27.6% | $0.76 |    $0.67 |     2.7 |
|  14 | claude |        1 |   0 |       14 |   9 |   1 |       30.7 |   16.7 |    26.8% | $0.95 |    $0.74 |     3.5 |
|  15 | claude |        3 |   1 |       15 |  10 |   1 |       36.0 |   21.0 |    27.4% | $0.78 |    $0.74 |     3.5 |
|  16 | claude |        2 |   0 |       15 |   9 |   2 |       34.0 |   19.0 |    23.0% | $0.65 |    $0.78 |     2.6 |
|  17 | claude |        2 |   0 |       15 |   9 |   2 |       34.1 |   19.1 |    21.9% | $0.74 |    $0.83 |     2.9 |
|  18 | claude |        1 |   0 |       15 |   9 |   2 |       34.1 |   19.1 |    21.4% | $0.77 |    $0.89 |     2.6 |
|  19 | claude |        2 |   0 |       15 |   9 |   2 |       34.2 |   19.2 |    20.4% | $0.52 |    $0.92 |     1.8 |
|  20 | claude |        3 |   0 |       15 |   7 |   4 |       20.8 |    5.8 |    14.4% | $0.56 |    $0.96 |     2.2 |
|  21 | codex  |        1 |   0 |       15 |   7 |   4 |       20.8 |    5.8 |    14.1% | $0.01 |    $0.96 |     0.1 |
|  22 | codex  |       14 |  13 |       28 |  20 |   3 |       91.6 |   63.6 |    32.3% | $0.21 |    $0.52 |     2.5 |
|  23 | codex  |       14 |   6 |       34 |  18 |  11 |       48.1 |   14.1 |    22.7% | $0.22 |    $0.44 |     2.3 |
|  24 | codex  |       15 |   2 |       36 |  16 |   7 |       53.5 |   17.5 |    17.3% | $0.17 |    $0.42 |     1.9 |
|  25 | codex  |       16 |   3 |       39 |  17 |   7 |       58.8 |   19.8 |    15.7% | $0.20 |    $0.39 |     2.1 |
|  26 | codex  |       14 |   3 |       42 |  19 |   6 |       70.9 |   28.9 |    15.6% | $0.17 |    $0.37 |     1.7 |
|  27 | codex  |        8 |   8 |       50 |  27 |   6 |      108.5 |   58.5 |    20.9% | $0.33 |    $0.31 |     1.4 |
|  28 | codex  |        7 |   2 |       52 |  25 |  10 |       82.1 |   30.1 |    18.1% | $0.35 |    $0.31 |     1.6 |
|  29 | codex  |        7 |   1 |       53 |  23 |  11 |       76.2 |   23.2 |    15.8% | $0.29 |    $0.31 |     1.2 |
|  30 | codex  |        8 |   2 |       55 |  25 |   7 |       98.2 |   43.2 |    16.5% | $0.32 |    $0.30 |     1.4 |
|  31 | codex  |        6 |   1 |       56 |  24 |   8 |       90.8 |   34.8 |    15.1% | $0.32 |    $0.30 |     1.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |       15 |       18.3 |    3.3 |    10.4% |       – |
| all sources    | Chao2     |        31 |       56 |       31.0 |   84.0 |    60.0% |       – |
| codex × claude | Chapman   |         – |       56 |      140.0 |   84.0 |        – |       4 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                                                                                           | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A falsy look-ahead view (e.g. numeric 0) is ignored because the optional argument is checked for truthiness, so its tiles are never prefetched              | packages/tiles/src/stream.ts:78 (update)                                                                        |     1 |     1 |      0 | low      |
| D2  | planeFloor drops a level without checking that the finer grid already fits the tile limit, so an aligned box gets a coarser floor than the finest that fits | packages/tiles/src/scheme.ts:148 (planeFloor)                                                                   |     1 |     1 |      1 | low      |
| D3  | A standInLevels or finerLevels of Infinity hangs a frame on the plane scheme                                                                                | packages/tiles/src/pyramid.ts:255 (ancestorHeld), packages/tiles/src/pyramid.ts:265 (finerHeld)                 |     2 |     1 |      5 | medium   |
| D4  | An in-flight bake dropped by trimInFlight loses the edit that met it, and its payload then lands as fresh                                                   | packages/tiles/src/pyramid.ts:179 (trimInFlight), packages/tiles/src/pyramid.ts:168 (arrive)                    |     2 |     0 |     16 | medium   |
| D5  | planeFloor returns no floor for point-sized content, so no level can stand in for it                                                                        | packages/tiles/src/scheme.ts:148 (planeFloor)                                                                   |     3 |     0 |      5 | low      |
| D6  | bakeOrder spends the byte room on level-above tiles that are already held, so under a tight byte bound the ring is never prefetched                         | packages/tiles/src/pyramid.ts:233 (bakeOrder)                                                                   |     4 |     0 |      1 | medium   |
| D7  | A bake that answers null still takes a slot of budget.tiles, so async bakes run only `tiles` at a time                                                      | packages/tiles/src/pyramid.ts:142 (run)                                                                         |     4 |     3 |      5 | medium   |
| D8  | TileStream enumerates every key of its fixed level with no cap, so a zoomed-out or far view hangs or throws                                                 | packages/tiles/src/stream.ts:79 (TileStream.update)                                                             |     5 |     2 |      2 | medium   |
| D9  | Plane tile bounds are inexact far from the origin when tilePx is not a power of two                                                                         | packages/tiles/src/scheme.ts:89 (createPlaneScheme boundsOf)                                                    |     5 |     0 |      1 | low      |
| D10 | Far from the origin, levelFor caps the level at exactLevel, so blurred tiles are drawn instead of going live                                                | packages/tiles/src/scheme.ts:96 (createPlaneScheme levelFor), packages/tiles/src/pyramid.ts:96 (run)            |     6 |     0 |      1 | low      |
| D11 | A view coarser than the floor's level by more than finerLevels gets no stand-in                                                                             | packages/tiles/src/pyramid.ts:244 (drawsFor), packages/tiles/src/pyramid.ts:285 (finerHeld)                     |     9 |     0 |      2 | low      |
| D12 | TileStream.dispose leaves payloads unreleased and held populated when one release throws                                                                    | packages/tiles/src/stream.ts:107 (dispose)                                                                      |     9 |     0 |      1 | low      |
| D13 | clear() forgets in-flight bakes, so a bake requested before the clear arrives after it and is held as a fresh tile                                          | packages/tiles/src/pyramid.ts:149 (clear)                                                                       |    12 |     0 |      2 | low      |
| D14 | A tile whose bake was restarted after an edit still arrives marked stale, so it is baked a second time                                                      | packages/tiles/src/pyramid.ts:105 (TilePyramid.dirty), packages/tiles/src/pyramid.ts:182 (arrive)               |    13 |     0 |      1 | low      |
| D15 | Tiles prefetched beyond the byte bound get evicted and rebaked in a loop, so frames keep being requested while the view is still                            | packages/tiles/src/pyramid.ts:131 (TilePyramid.run, room), packages/tiles/src/pyramid.ts:225 (bakeOrder, extra) |    15 |     0 |      1 | medium   |
| D16 | A throwing release callback interrupts tile cache teardown.                                                                                                 | packages/tiles/src/cache.ts:148 (TileCache.clear)                                                               |    22 |     5 |      0 | medium   |
| D17 | The byte-budget search stops when adjacent levels have the same cost, even though a coarser level fits.                                                     | packages/tiles/src/pyramid.ts:119 (TilePyramid.run)                                                             |    22 |     2 |      0 | medium   |
| D18 | Stale prefetched tiles are skipped when the cache has no free room.                                                                                         | packages/tiles/src/pyramid.ts:253 (TilePyramid.bakeOrder)                                                       |    22 |     5 |      0 | medium   |
| D19 | A newly arrived finer stand-in hides descendants that have already faded in.                                                                                | packages/tiles/src/pyramid.ts:352 (TilePyramid.finerHeld)                                                       |    22 |     5 |      0 | medium   |
| D20 | Stand-in lookup misses deeper pinned tiles when the floor contains tiles at mixed levels.                                                                   | packages/tiles/src/pyramid.ts:348 (TilePyramid.finerHeld)                                                       |    22 |     5 |      0 | medium   |
| D21 | One forgotten bake causes unrelated synchronous arrivals to be marked stale indefinitely.                                                                   | packages/tiles/src/pyramid.ts:187 (TilePyramid.arrive)                                                          |    22 |     3 |      0 | medium   |
| D22 | A zero-width query returns one tile inside a grid cell but no tiles at a grid edge.                                                                         | packages/tiles/src/scheme.ts:66 (createPlaneScheme.keysMeeting)                                                 |    22 |     2 |      0 | low      |
| D23 | Extreme finite zoom collapses otherwise representable plane tiles.                                                                                          | packages/tiles/src/scheme.ts:64 (createPlaneScheme)                                                             |    22 |     1 |      0 | low      |
| D24 | The pyramid enumerates and materializes every candidate key before checking the byte budget.                                                                | packages/tiles/src/pyramid.ts:110 (TilePyramid.run)                                                             |    22 |     1 |      0 | medium   |
| D25 | Disposing the stream from an abort listener can cause the ongoing update to start new loads after disposal.                                                 | packages/tiles/src/stream.ts:86 (TileStream.update)                                                             |    22 |     5 |      0 | medium   |
| D26 | An aborted load returned to the queue for retry is scheduled ahead of nearer tiles.                                                                         | packages/tiles/src/stream.ts:147 (TileStream.pump)                                                              |    22 |     5 |      0 | medium   |
| D27 | A disposed stream retains the keys from its last view.                                                                                                      | packages/tiles/src/stream.ts:122 (TileStream.dispose)                                                           |    22 |     5 |      0 | low      |
| D28 | A failure to size an incoming tile discards the existing cached tile.                                                                                       | packages/tiles/src/cache.ts:89 (TileCache.put)                                                                  |    22 |     3 |      0 | low      |
| D29 | Computing a floor for subnormal content bounds throws.                                                                                                      | packages/tiles/src/scheme.ts:149 (planeFloor)                                                                   |    23 |     1 |      0 | low      |
| D30 | The stream skips coarsening when its starting level already exceeds maxHeld.                                                                                | packages/tiles/src/stream.ts:104 (wantedAt)                                                                     |    23 |     4 |      0 | high     |
| D31 | A canceled load can permanently mark a returning tile as loaded.                                                                                            | packages/tiles/src/stream.ts:158 (pump)                                                                         |    23 |     2 |      0 | medium   |
| D32 | Inserting a tile gives it eviction protection before it is drawn.                                                                                           | packages/tiles/src/cache.ts:91 (put)                                                                            |    23 |     1 |      0 | medium   |
| D33 | Searching for sparse finer stand-ins can freeze a frame.                                                                                                    | packages/tiles/src/pyramid.ts:353 (finerHeld)                                                                   |    23 |     3 |      0 | high     |
| D34 | An old stale-arrival presumption can mask damage to a later bake.                                                                                           | packages/tiles/src/pyramid.ts:187 (arrive)                                                                      |    23 |     1 |      0 | medium   |
| D35 | boxesMeet can report that an empty box overlaps a tile.                                                                                                     | packages/tiles/src/scheme.ts:133 (boxesMeet)                                                                    |    24 |     1 |      0 | low      |
| D36 | planeFloor can return a floor with more tiles than the fractional tile limit it accepts.                                                                    | packages/tiles/src/scheme.ts:155 (planeFloor)                                                                   |    24 |     3 |      0 | low      |
| D37 | Polling a pending bake can erase a recorded edit, so the bake arrives as fresh.                                                                             | packages/tiles/src/pyramid.ts:173 (defer)                                                                       |    25 |     1 |      0 | medium   |
| D38 | A cold cache can bake past its byte budget and retain offscreen tiles until another frame.                                                                  | packages/tiles/src/pyramid.ts:134 (run)                                                                         |    25 |     1 |      0 | medium   |
| D39 | Baking at the top level requests keys one level above the supported maximum.                                                                                | packages/tiles/src/pyramid.ts:251 (bakeOrder)                                                                   |    25 |     1 |      0 | medium   |
| D40 | An edit issued during the initial bake call is lost when that call defers.                                                                                  | packages/tiles/src/pyramid.ts:143 (run)                                                                         |    26 |     1 |      0 | low      |
| D41 | The plane scheme can generate duplicate child keys from an exact parent key.                                                                                | packages/tiles/src/scheme.ts:82 (createPlaneScheme)                                                             |    26 |     1 |      0 | low      |
| D42 | A stale fallback two levels away is never queued for refresh.                                                                                               | packages/tiles/src/pyramid.ts:251 (bakeOrder)                                                                   |    26 |     1 |      0 | low      |
| D43 | Restarting a bake can still mark its new payload stale when it arrives                                                                                      | packages/tiles/src/bakeLedger.ts:70 (BakeLedger.restart)                                                        |    27 |     2 |      0 | medium   |
| D44 | When releasing the replaced payload throws, the new tile payload is left unowned by the cache                                                               | packages/tiles/src/cache.ts:88 (TileCache.put)                                                                  |    27 |     2 |      0 | medium   |
| D45 | A fade destination drawn at zero weight can appear in the stale list                                                                                        | packages/tiles/src/pyramidPicture.ts:139 (Painter.draw)                                                         |    27 |     4 |      0 | low      |
| D46 | Distinct area-and-payload pairs can collapse into one quad, so one of them is not drawn                                                                     | packages/tiles/src/pyramidPicture.ts:150 (Painter.draw)                                                         |    27 |     3 |      0 | low      |
| D47 | A flight destination (look-ahead view) also queues its offscreen ring of tiles                                                                              | packages/tiles/src/stream.ts:82 (TileStream.update)                                                             |    27 |     3 |      0 | low      |
| D48 | An update made from an abort listener is overwritten by the older view when the outer update resumes                                                        | packages/tiles/src/stream.ts:88 (TileStream.update)                                                             |    27 |     5 |      0 | medium   |
| D49 | The stream stops coarsening before reaching a coarser level that would meet its tile cap                                                                    | packages/tiles/src/pyramidLevel.ts:42 (coarsenUntil)                                                            |    27 |     3 |      0 | medium   |
| D50 | A full cache leaves no room for prefetch after a pan, so prefetch can be suppressed indefinitely                                                            | packages/tiles/src/pyramid.ts:139 (TilePyramid.run)                                                             |    27 |     4 |      0 | medium   |
| D51 | Forgotten bake history makes fresh bakes arrive marked stale indefinitely                                                                                   | packages/tiles/src/bakeLedger.ts:53 (BakeLedger.ask)                                                            |    28 |     4 |      0 | medium   |
| D52 | A stale stand-in can hide a completed edit when the old level's tile is missing                                                                             | packages/tiles/src/pyramidPicture.ts:101 (Painter.atLevel)                                                      |    28 |     1 |      0 | medium   |
| D53 | A byte-forced downshift to a coarser level can stick after the finer level fits the byte budget again                                                       | packages/tiles/src/pyramid.ts:127 (TilePyramid.run)                                                             |    29 |     1 |      0 | low      |
| D54 | A reentrant cache replacement leaves phantom bytes in the cache                                                                                             | packages/tiles/src/cache.ts:92 (TileCache.put)                                                                  |    30 |     1 |      0 | low      |
| D55 | A throwing release or error callback during load settlement produces an unhandled rejection                                                                 | packages/tiles/src/stream.ts:166 (TileStream.pump)                                                              |    30 |     1 |      0 | low      |
| D56 | Calling update from the load error callback loses the failed tile's retry                                                                                   | packages/tiles/src/stream.ts:179 (TileStream.pump)                                                              |    31 |     1 |      0 | medium   |
