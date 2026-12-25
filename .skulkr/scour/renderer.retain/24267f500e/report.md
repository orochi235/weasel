# renderer.retain: saturation

Repeated blind reviews of the area `renderer.retain` (10 files, 982 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.31. `skulkr scour report renderer.retain` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.01 |    $0.01 |     0.2 |
|   2 | codex  |       12 |  11 |       12 |  11 |   1 |       25.8 |   13.8 |    71.6% | $0.38 |    $0.03 |     2.7 |
|   3 | codex  |       10 |   4 |       16 |   9 |   7 |       19.9 |    3.9 |    22.0% | $0.38 |    $0.05 |     2.7 |
|   4 | codex  |       11 |   4 |       20 |  11 |   4 |       31.3 |   11.3 |    26.0% | $0.45 |    $0.06 |     3.5 |
|   5 | codex  |       10 |   1 |       21 |  10 |   3 |       34.3 |   13.3 |    19.8% | $0.31 |    $0.07 |     2.2 |
|   6 | codex  |       12 |   1 |       22 |   9 |   3 |       33.3 |   11.3 |    13.9% | $0.40 |    $0.09 |     2.9 |
|   7 | codex  |        4 |   4 |       26 |  13 |   3 |       50.1 |   24.1 |    19.8% | $0.48 |    $0.09 |     2.0 |
|   8 | codex  |        5 |   2 |       28 |  12 |   6 |       38.5 |   10.5 |    15.9% | $0.50 |    $0.10 |     2.1 |
|   9 | codex  |        6 |   4 |       32 |  15 |   6 |       48.7 |   16.7 |    18.9% | $0.44 |    $0.10 |     2.0 |
|  10 | codex  |        4 |   0 |       32 |  14 |   5 |       49.6 |   17.6 |    17.1% | $0.45 |    $0.12 |     2.1 |
|  11 | codex  |        5 |   0 |       32 |  12 |   6 |       42.9 |   10.9 |    13.5% | $0.45 |    $0.13 |     2.0 |
|  12 | codex  |        2 |   2 |       34 |  14 |   6 |       49.0 |   15.0 |    15.6% | $0.41 |    $0.14 |     1.7 |
|  13 | codex  |        2 |   1 |       35 |  14 |   7 |       47.9 |   12.9 |    15.2% | $0.72 |    $0.15 |     3.7 |
|  14 | codex  |        3 |   3 |       38 |  17 |   7 |       57.2 |   19.2 |    18.2% | $0.59 |    $0.16 |     3.0 |
|  15 | codex  |        1 |   1 |       39 |  18 |   7 |       60.6 |   21.6 |    19.2% | $0.59 |    $0.17 |     3.4 |
|  16 | codex  |        2 |   1 |       40 |  18 |   8 |       59.0 |   19.0 |    18.7% | $0.45 |    $0.18 |     2.2 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         2 |        2 |        2.0 |    0.0 |    11.1% |       – |
| all sources | Chao2     |        33 |       44 |       16.0 |   29.3 |    22.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                       | where                                                                                           | first | codex | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A vertical pan can reuse a retained surface at the wrong device-pixel alignment.                                                             | packages/renderer/src/retain/RetainedSurfaces.ts:196; packages/renderer/src/draw/retained.ts:86 |     1 |     4 | medium   |
| D2  | Released baked tiles remain visible inside cached retained groups                                                                            | packages/renderer/src/retain/TileTextures.ts:95 (release)                                       |     2 |     5 | medium   |
| D3  | A failed tile resolve leaks the destination texture                                                                                          | packages/renderer/src/retain/TileTextures.ts:77 (keep)                                          |     2 |     3 | low      |
| D4  | A failed finish leaves the incremental bake's scratch buffer owned                                                                           | packages/renderer/src/retain/bakeTile.ts:129 (finish)                                           |     2 |     3 | low      |
| D5  | Retained bounds can cut off content on fractionally sized canvases                                                                           | packages/renderer/src/retain/contentBounds.ts:34 (snapOut)                                      |     2 |     5 | medium   |
| D6  | Panning can request a retained texture larger than the device supports                                                                       | packages/renderer/src/retain/RetainedSurfaces.ts:232 (reserve)                                  |     2 |     5 | medium   |
| D7  | Editing a retained group's uniform-free effect in place leaves the old effect visible                                                        | packages/renderer/src/retain/retainedKey.ts:44 (keepKey)                                        |     2 |     5 | medium   |
| D8  | Local-unit custom paints can be incorrectly reused through a pan                                                                             | packages/renderer/src/retain/movesWithView.ts:56 (paintMoves)                                   |     2 |     1 | low      |
| D9  | Retained images and sprites can outlive closed bitmaps                                                                                       | packages/renderer/src/retain/retainedKey.ts:55 (sameKey)                                        |     2 |     1 | medium   |
| D10 | Bakes without canvas renders accumulate text-layer GPU buffers                                                                               | packages/renderer/src/retain/bakeTile.ts:90 (bake)                                              |     2 |     2 | medium   |
| D11 | Bakes without canvas renders accumulate effect targets of unused sizes                                                                       | packages/renderer/src/retain/bakeTile.ts:90 (bake)                                              |     2 |     4 | medium   |
| D12 | Tile context setup can leave an open GPU pass on failure                                                                                     | packages/renderer/src/retain/bakeTile.ts:31 (drawTile)                                          |     2 |     4 | medium   |
| D13 | Tiled retained surfaces repeat shaders that read raw framebuffer coordinates.                                                                | packages/renderer/src/retain/RetainedSurfaces.ts:263 (reserve)                                  |     3 |     4 | medium   |
| D14 | The path pan verdict ignores screen-space marker paint.                                                                                      | packages/renderer/src/retain/movesWithView.ts:38 (commandMoves)                                 |     3 |     2 | medium   |
| D15 | Retained marker pixels survive a marker registry override.                                                                                   | packages/renderer/src/retain/RetainedSurfaces.ts:162 (lookup)                                   |     3 |     2 | medium   |
| D16 | A cache-hit surface keeps an unused scratch buffer allocated.                                                                                | packages/renderer/src/retain/RetainedSurfaces.ts:300 (endFrame)                                 |     3 |     1 | low      |
| D17 | Tile-only rendering never drains the image cache's pending GPU deletions.                                                                    | packages/renderer/src/retain/bakeTile.ts:88 (BakedTiles.bake)                                   |     4 |     1 | medium   |
| D18 | Retained bounds exclude transparent pixels that an isolated color matrix makes visible.                                                      | packages/renderer/src/retain/contentBounds.ts:28 (contentBox)                                   |     4 |     1 | medium   |
| D19 | Oversized bakes return a tile backed by an invalid GPU target.                                                                               | packages/renderer/src/retain/TileTextures.ts:60 (scratchFor)                                    |     4 |     1 | medium   |
| D20 | Redraws at one sample count leave idle scratch storage for the other sample count allocated.                                                 | packages/renderer/src/retain/RetainedSurfaces.ts:300 (endFrame)                                 |     4 |     1 | low      |
| D21 | Reordering overlapping effect uniform writes reuses stale pixels.                                                                            | packages/renderer/src/retain/retainedKey.ts:112 (sameUniforms)                                  |     5 |     1 | low      |
| D22 | A large pan tolerance allows retained pixels to be reused when the clip moves by a visibly different amount.                                 | packages/renderer/src/retain/retainedKey.ts:95 (near)                                           |     6 |     1 | low      |
| D23 | Failed scratch resize leaves the already-deleted target cached in the scratch field, so a later bake reuses it and cleanup double-deletes it | packages/renderer/src/retain/TileTextures.ts:58 (scratchFor)                                    |     – |     0 | medium   |
| D24 | TileTextures.release never evicts from the tile's own size bucket, even when that size was the one freed into longest ago                    | packages/renderer/src/retain/TileTextures.ts:96 (release)                                       |     – |     0 | low      |
| D25 | commandsBounds adds cull slack measured in CSS pixels in whatever units its transform maps into                                              | packages/renderer/src/retain/contentBounds.ts:99 (commandsBounds)                               |     – |     0 | low      |
| D26 | A panning surface retries margins that exceed the device texture limit                                                                       | packages/renderer/src/retain/RetainedSurfaces.ts:207 (lookup)                                   |     7 |     5 | medium   |
| D27 | Retained pixels omit a shader that becomes available after the first draw                                                                    | packages/renderer/src/retain/retainStamp.ts:9 (retainStampFor)                                  |     7 |     3 | medium   |
| D28 | A retained effect freezes array uniform slots supplied by an earlier pass                                                                    | packages/renderer/src/retain/retainedKey.ts:118 (sameUniforms)                                  |     7 |     4 | medium   |
| D29 | A zero retain budget still retains offscreen groups                                                                                          | packages/renderer/src/retain/RetainedSurfaces.ts:318 (room)                                     |     7 |     1 | low      |
| D30 | Retained runtime image patterns survive release of their bitmap name                                                                         | packages/renderer/src/retain/retainStamp.ts:10 (retainStampFor)                                 |     8 |     2 | medium   |
| D31 | Tile size validation ignores the scratch renderbuffer limit                                                                                  | packages/renderer/src/retain/TileTextures.ts:78 (requireSide)                                   |     8 |     3 | low      |
| D32 | A failed incremental tile draw leaves partial color in the bake                                                                              | packages/renderer/src/retain/bakeTile.ts:128 (BakedTiles.begin)                                 |     9 |     2 | medium   |
| D33 | Retained effects can skip a changed uniform upload type                                                                                      | packages/renderer/src/retain/retainedKey.ts:125 (sameUniform)                                   |     9 |     1 | low      |
| D34 | Box-relative marker paints disable whole-pixel pan reuse                                                                                     | packages/renderer/src/retain/movesWithView.ts:66 (markersMove)                                  |     9 |     1 | low      |
| D35 | Incremental baking can change its world paint frame between chunks                                                                           | packages/renderer/src/retain/bakeTile.ts:110 (BakedTiles.begin)                                 |     9 |     2 | medium   |
| D36 | A paint-kind loader registered late never starts for an already-retained group, so its retained pixels keep omitting that paint              | packages/renderer/src/retain/retainStamp.ts:15 (retainStampFor)                                 |    12 |     2 | medium   |
| D37 | A failed pan redraw can keep obsolete surfaces blocking the retention budget indefinitely                                                    | packages/renderer/src/retain/RetainedSurfaces.ts:192 (lookup)                                   |    12 |     1 | medium   |
| D38 | Changing the default open-fill rule does not invalidate retained groups, so their retained fills and clips stay stale                        | packages/renderer/src/retain/retainStamp.ts:15 (retainStampFor)                                 |    13 |     1 | medium   |
| D39 | Retained effects and patterns keep the old pixels after a registered image changes source                                                    | packages/renderer/src/retain/retainStamp.ts:12 (retainStampFor)                                 |    14 |     1 | medium   |
| D40 | A retained bitmap pattern can keep painting after its bitmap is collected                                                                    | packages/renderer/src/retain/retainStamp.ts:15 (retainStampFor)                                 |    14 |     1 | low      |
| D41 | An on-screen retained image pattern becomes eligible for idle eviction                                                                       | packages/renderer/src/retain/RetainedSurfaces.ts:182 (lookup)                                   |    14 |     1 | medium   |
| D42 | Tile culling uses horizontal device scale for vertical bounds                                                                                | packages/renderer/src/retain/tileCull.ts:28 (boxTree)                                           |     – |     0 | medium   |
| D43 | A fresh retained draw can reuse a culled group with stale opacity                                                                            | packages/renderer/src/retain/tileCull.ts:76 (culledCopy)                                        |     – |     0 | medium   |
| D44 | cullToTile builds new group objects and children arrays for every tile on every redraw, so caches keyed on array identity always miss        | packages/renderer/src/retain/tileCull.ts:55 (cullToTile)                                        |     – |     0 | low      |
| D45 | Retained image pixels survive a switch to mipmapped sampling, so the stale non-mipmapped result keeps being drawn                            | packages/renderer/src/retain/RetainedSources.ts:25 (RetainedSources.stale)                      |    15 |     2 | medium   |
| D46 | A successful pan can be mistaken for a failed margin allocation                                                                              | packages/renderer/src/retain/RetainedSurfaces.ts:207 (RetainedSurfaces.lookup)                  |    16 |     1 | low      |
