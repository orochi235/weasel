# tiles: saturation

Repeated blind reviews of the area `tiles` (5 files, 778 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.15, or 40 occasions have run.
Stopped: D4 has been found 16 times, so it goes to a spot fix first. The next defect should cost about $2.07. `skulkr scour report tiles` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |        19 |       14 |       21.7 |    7.7 |    15.2% |       – |
| all sources    | Chao2     |        20 |       15 |       20.8 |    5.8 |    14.4% |       – |
| codex × claude | Chapman   |         – |       15 |       21.5 |    6.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                      | where                                                                                                           | first | codex | claude | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A falsy look-ahead view (e.g. numeric 0) is ignored because the optional argument is checked for truthiness, so its tiles are never prefetched              | packages/tiles/src/stream.ts:78 (update)                                                                        |     1 |     1 |      0 | low      |
| D2  | planeFloor drops a level without checking that the finer grid already fits the tile limit, so an aligned box gets a coarser floor than the finest that fits | packages/tiles/src/scheme.ts:148 (planeFloor)                                                                   |     1 |     1 |      1 | low      |
| D3  | A standInLevels or finerLevels of Infinity hangs a frame on the plane scheme                                                                                | packages/tiles/src/pyramid.ts:255 (ancestorHeld), packages/tiles/src/pyramid.ts:265 (finerHeld)                 |     2 |     0 |      5 | medium   |
| D4  | An in-flight bake dropped by trimInFlight loses the edit that met it, and its payload then lands as fresh                                                   | packages/tiles/src/pyramid.ts:179 (trimInFlight), packages/tiles/src/pyramid.ts:168 (arrive)                    |     2 |     0 |     16 | low      |
| D5  | planeFloor returns no floor for point-sized content, so no level can stand in for it                                                                        | packages/tiles/src/scheme.ts:148 (planeFloor)                                                                   |     3 |     0 |      5 | low      |
| D6  | bakeOrder spends the byte room on level-above tiles that are already held, so under a tight byte bound the ring is never prefetched                         | packages/tiles/src/pyramid.ts:233 (bakeOrder)                                                                   |     4 |     0 |      1 | medium   |
| D7  | A bake that answers null still takes a slot of budget.tiles, so async bakes run only `tiles` at a time                                                      | packages/tiles/src/pyramid.ts:142 (run)                                                                         |     4 |     0 |      5 | medium   |
| D8  | TileStream enumerates every key of its fixed level with no cap, so a zoomed-out or far view hangs or throws                                                 | packages/tiles/src/stream.ts:79 (TileStream.update)                                                             |     5 |     0 |      2 | medium   |
| D9  | Plane tile bounds are inexact far from the origin when tilePx is not a power of two                                                                         | packages/tiles/src/scheme.ts:89 (createPlaneScheme boundsOf)                                                    |     5 |     0 |      1 | low      |
| D10 | Far from the origin, levelFor caps the level at exactLevel, so blurred tiles are drawn instead of going live                                                | packages/tiles/src/scheme.ts:96 (createPlaneScheme levelFor), packages/tiles/src/pyramid.ts:96 (run)            |     6 |     0 |      1 | low      |
| D11 | A view coarser than the floor's level by more than finerLevels gets no stand-in                                                                             | packages/tiles/src/pyramid.ts:244 (drawsFor), packages/tiles/src/pyramid.ts:285 (finerHeld)                     |     9 |     0 |      2 | low      |
| D12 | TileStream.dispose leaves payloads unreleased and held populated when one release throws                                                                    | packages/tiles/src/stream.ts:107 (dispose)                                                                      |     9 |     0 |      1 | low      |
| D13 | clear() forgets in-flight bakes, so a bake requested before the clear arrives after it and is held as a fresh tile                                          | packages/tiles/src/pyramid.ts:149 (clear)                                                                       |    12 |     0 |      2 | low      |
| D14 | A tile whose bake was restarted after an edit still arrives marked stale, so it is baked a second time                                                      | packages/tiles/src/pyramid.ts:105 (TilePyramid.dirty), packages/tiles/src/pyramid.ts:182 (arrive)               |    13 |     0 |      1 | low      |
| D15 | Tiles prefetched beyond the byte bound get evicted and rebaked in a loop, so frames keep being requested while the view is still                            | packages/tiles/src/pyramid.ts:131 (TilePyramid.run, room), packages/tiles/src/pyramid.ts:225 (bakeOrder, extra) |    15 |     0 |      1 | medium   |
