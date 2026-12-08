# renderer.patterns: saturation

Repeated blind reviews of the area `renderer.patterns` (9 files, 889 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.48, or 40 occasions have run.
Stopped: D2 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.19. `skulkr scour report renderer.patterns` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        8 |   8 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.35 |    $0.04 |     2.4 |
|   3 | codex  |        6 |   1 |        9 |   4 |   5 |       10.1 |    1.1 |    12.7% | $0.25 |    $0.07 |     2.0 |
|   4 | codex  |        7 |   2 |       11 |   5 |   2 |       15.7 |    4.7 |    18.8% | $0.24 |    $0.08 |     1.8 |
|   5 | codex  |        8 |   3 |       14 |   8 |   1 |       25.2 |   11.2 |    26.0% | $0.27 |    $0.08 |     2.0 |
|   6 | codex  |        8 |   1 |       15 |   6 |   3 |       20.0 |    5.0 |    13.5% | $0.26 |    $0.09 |     1.8 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         7 |       16 |       23.0 |    7.0 |    16.1% |       – |
| claude      | Chao2     |        16 |        6 |        6.5 |    0.5 |    13.4% |       – |
| all sources | Chao2     |        23 |       22 |        6.0 |    9.7 |    16.6% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                              | where                                                                                                                           | first | codex | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------|------:|------:|----------|
| D1  | An image pattern can stay blank in a retained group after decoding                                                                                                  | packages/renderer/src/patterns/resolveImage.ts:27 (sync)                                                                        |     2 |     1 | medium   |
| D2  | Wide translucent hatches omit lines that reach into the tile                                                                                                        | packages/renderer/src/patterns/tileGeometry.ts:141 (forwardDiagonals)                                                           |     2 |     5 | medium   |
| D3  | Increasing a translucent dot radius can make the tile lighter                                                                                                       | packages/renderer/src/patterns/tileGeometry.ts:77 (tileGeometry)                                                                |     2 |     5 | medium   |
| D4  | Tile drawing callbacks are typed as receiving an HTML canvas context                                                                                                | packages/renderer/src/patterns/rasterizeTile.ts:21 (rasterizeTile)                                                              |     2 |     4 | medium   |
| D5  | A tile spec's extra toJSON hook can make unrelated fills share one texture                                                                                          | packages/renderer/src/patterns/resolveSpec.ts:54 (specId)                                                                       |     2 |     2 | low      |
| D6  | Calls on an old fake canvas appear in the newest canvas's log                                                                                                       | packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts:62 (FakeOffscreenCanvas constructor)                           |     2 |     4 | low      |
| D7  | The text outline option misstates how raster export handles small text                                                                                              | packages/renderer/src/rendererTypes.ts:145 (WeaselRendererOptions.textOutlineMinScreenSize)                                     |     2 |     1 | low      |
| D8  | Resetting the pattern spec cache abandons its owned bitmaps                                                                                                         | packages/renderer/src/patterns/resolveSpec.ts:68 (_resetPatternSpecCacheForTests)                                               |     2 |     4 | low      |
| D9  | A tile size of positive infinity produces a capped built-in tile but no custom tile.                                                                                | packages/renderer/src/patterns/rasterizeTile.ts:9 (rasterizeTile), packages/renderer/src/patterns/tileGeometry.ts:30 (tileSize) |     3 |     3 | low      |
| D10 | A small image node can make a full-size SVG pattern blurry.                                                                                                         | packages/renderer/src/patterns/resolveImage.ts:29 (sync)                                                                        |     4 |     1 | medium   |
| D11 | Subpixel chunks saturate well before the requested density.                                                                                                         | packages/renderer/src/patterns/tileGeometry.ts:91 (tileGeometry)                                                                |     4 |     1 | low      |
| D12 | Image patterns keep runtime bitmaps alive even though the image cache holds them weakly.                                                                            | packages/renderer/src/patterns/resolveImage.ts:34 (sync)                                                                        |     5 |     2 | medium   |
| D13 | A negative chunk tile size still runs the full scatter loop.                                                                                                        | packages/renderer/src/patterns/tileGeometry.ts:88 (tileGeometry)                                                                |     5 |     2 | medium   |
| D14 | Extra application fields can cause resolution of an otherwise valid tile paint to fail.                                                                             | packages/renderer/src/patterns/resolveSpec.ts:52 (specId)                                                                       |     5 |     1 | low      |
| D15 | An infinite hatch width produces no raster lines and invalid SVG stroke widths.                                                                                     | packages/renderer/src/patterns/tileGeometry.ts:142 (forwardDiagonals)                                                           |     6 |     1 | low      |
| D16 | Async readback decodes with width/height from the caller's mutable rect instead of the checked copy, misordering rows or throwing if the rect changes before settle | packages/renderer/src/readPixels.ts:26                                                                                          |     – |     0 | medium   |
| D17 | chunks tile scattering stops at the first chunk that covers the tile, so every later chunk is dropped                                                               | packages/renderer/src/patterns/tileGeometry.ts:89 (tileGeometry, `chunks` case)                                                 |     – |     0 | low      |
| D18 | createTilePattern rejects a size below 1, though its options say sizes are rounded to whole pixels                                                                  | packages/renderer/src/patterns/rasterizeTile.ts:6 (rasterizeTile)                                                               |     – |     0 | low      |
| D19 | A revived pattern tile can differ from the original because the JSON round-trip turns NaN and Infinity fields into null                                             | packages/renderer/src/patterns/resolveSpec.ts:45 (specId), :117 (revive)                                                        |     – |     0 | low      |
| D20 | The chunks tile caps its count at s², which still hangs on a large tile                                                                                             | packages/renderer/src/patterns/tileGeometry.ts:83 (tileGeometry, chunks)                                                        |     – |     0 | low      |
| D21 | Reviving an evicted pattern tile bypasses the failed-rasterize memo, so a failing tile retries canvas rasterization on every draw                                   | packages/renderer/src/patterns/resolveSpec.ts:118 (revive)                                                                      |     – |     0 | low      |
| D22 | A tile paint's size has no upper bound, so a very large size allocates a canvas of that size when the tile is rasterized                                            | packages/renderer/src/patterns/rasterizeTile.ts:5 (rasterizeTile)                                                               |     – |     0 | low      |
