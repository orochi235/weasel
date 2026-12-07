# renderer.retain: saturation

Repeated blind reviews of the area `renderer.retain` (6 files, 982 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report renderer.retain` rewrites this file from the ledger.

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

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       22 |       33.6 |   11.6 |    14.2% |       – |
| claude      | Chao2     |        16 |        0 |        0.0 |    0.0 |     0.0% |       – |
| all sources | Chao2     |        23 |       22 |        6.0 |   12.9 |    15.3% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                       | where                                                                                           | first | codex | severity |
|-----|--------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | A vertical pan can reuse a retained surface at the wrong device-pixel alignment.                             | packages/renderer/src/retain/RetainedSurfaces.ts:196; packages/renderer/src/draw/retained.ts:86 |     1 |     4 | medium   |
| D2  | Released baked tiles remain visible inside cached retained groups                                            | packages/renderer/src/retain/TileTextures.ts:95 (release)                                       |     2 |     5 | medium   |
| D3  | A failed tile resolve leaks the destination texture                                                          | packages/renderer/src/retain/TileTextures.ts:77 (keep)                                          |     2 |     3 | low      |
| D4  | A failed finish leaves the incremental bake's scratch buffer owned                                           | packages/renderer/src/retain/bakeTile.ts:129 (finish)                                           |     2 |     3 | low      |
| D5  | Retained bounds can cut off content on fractionally sized canvases                                           | packages/renderer/src/retain/contentBounds.ts:34 (snapOut)                                      |     2 |     5 | medium   |
| D6  | Panning can request a retained texture larger than the device supports                                       | packages/renderer/src/retain/RetainedSurfaces.ts:232 (reserve)                                  |     2 |     5 | medium   |
| D7  | Editing a retained group's uniform-free effect in place leaves the old effect visible                        | packages/renderer/src/retain/retainedKey.ts:44 (keepKey)                                        |     2 |     5 | medium   |
| D8  | Local-unit custom paints can be incorrectly reused through a pan                                             | packages/renderer/src/retain/movesWithView.ts:56 (paintMoves)                                   |     2 |     1 | low      |
| D9  | Retained images and sprites can outlive closed bitmaps                                                       | packages/renderer/src/retain/retainedKey.ts:55 (sameKey)                                        |     2 |     1 | medium   |
| D10 | Bakes without canvas renders accumulate text-layer GPU buffers                                               | packages/renderer/src/retain/bakeTile.ts:90 (bake)                                              |     2 |     2 | medium   |
| D11 | Bakes without canvas renders accumulate effect targets of unused sizes                                       | packages/renderer/src/retain/bakeTile.ts:90 (bake)                                              |     2 |     4 | medium   |
| D12 | Tile context setup can leave an open GPU pass on failure                                                     | packages/renderer/src/retain/bakeTile.ts:31 (drawTile)                                          |     2 |     4 | medium   |
| D13 | Tiled retained surfaces repeat shaders that read raw framebuffer coordinates.                                | packages/renderer/src/retain/RetainedSurfaces.ts:263 (reserve)                                  |     3 |     4 | medium   |
| D14 | The path pan verdict ignores screen-space marker paint.                                                      | packages/renderer/src/retain/movesWithView.ts:38 (commandMoves)                                 |     3 |     2 | medium   |
| D15 | Retained marker pixels survive a marker registry override.                                                   | packages/renderer/src/retain/RetainedSurfaces.ts:162 (lookup)                                   |     3 |     2 | medium   |
| D16 | A cache-hit surface keeps an unused scratch buffer allocated.                                                | packages/renderer/src/retain/RetainedSurfaces.ts:300 (endFrame)                                 |     3 |     1 | low      |
| D17 | Tile-only rendering never drains the image cache's pending GPU deletions.                                    | packages/renderer/src/retain/bakeTile.ts:88 (BakedTiles.bake)                                   |     4 |     1 | medium   |
| D18 | Retained bounds exclude transparent pixels that an isolated color matrix makes visible.                      | packages/renderer/src/retain/contentBounds.ts:28 (contentBox)                                   |     4 |     1 | medium   |
| D19 | Oversized bakes return a tile backed by an invalid GPU target.                                               | packages/renderer/src/retain/TileTextures.ts:60 (scratchFor)                                    |     4 |     1 | medium   |
| D20 | Redraws at one sample count leave idle scratch storage for the other sample count allocated.                 | packages/renderer/src/retain/RetainedSurfaces.ts:300 (endFrame)                                 |     4 |     1 | low      |
| D21 | Reordering overlapping effect uniform writes reuses stale pixels.                                            | packages/renderer/src/retain/retainedKey.ts:112 (sameUniforms)                                  |     5 |     1 | low      |
| D22 | A large pan tolerance allows retained pixels to be reused when the clip moves by a visibly different amount. | packages/renderer/src/retain/retainedKey.ts:95 (near)                                           |     6 |     1 | low      |
