# renderer.patterns: saturation

Repeated blind reviews of the area `renderer.patterns` (9 files, 889 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Not stopped yet. The next defect should cost about $0.31. `skulkr scour report renderer.patterns` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.01 |        – |     0.1 |
|   2 | codex  |        8 |   8 |        8 |   8 |   0 |       22.0 |   14.0 |    77.8% | $0.35 |    $0.04 |     2.4 |
|   3 | codex  |        6 |   1 |        9 |   4 |   5 |       10.1 |    1.1 |    12.7% | $0.25 |    $0.07 |     2.0 |
|   4 | codex  |        7 |   2 |       10 |   4 |   2 |       13.0 |    3.0 |    15.0% | $0.24 |    $0.08 |     1.8 |
|   5 | codex  |        8 |   3 |       13 |   7 |   1 |       21.4 |    8.4 |    23.3% | $0.27 |    $0.09 |     2.0 |
|   6 | codex  |        8 |   1 |       14 |   5 |   3 |       17.5 |    3.5 |    11.2% | $0.26 |    $0.10 |     1.8 |
|   7 | codex  |        5 |   5 |       19 |  10 |   3 |       33.3 |   14.3 |    22.2% | $0.50 |    $0.10 |     2.6 |
|   8 | codex  |        5 |   2 |       21 |   9 |   6 |       26.9 |    5.9 |    16.4% | $0.38 |    $0.11 |     1.8 |
|   9 | codex  |        3 |   1 |       22 |  10 |   5 |       30.9 |    8.9 |    18.5% | $0.44 |    $0.12 |     1.9 |
|  10 | codex  |        5 |   1 |       23 |   9 |   6 |       29.1 |    6.1 |    14.8% | $0.41 |    $0.13 |     1.8 |
|  11 | codex  |        3 |   3 |       26 |  12 |   6 |       36.9 |   10.9 |    19.5% | $0.35 |    $0.13 |     1.2 |
|  12 | codex  |        3 |   1 |       27 |  11 |   8 |       33.9 |    6.9 |    16.5% | $0.43 |    $0.14 |     2.2 |
|  13 | codex  |        3 |   1 |       28 |  12 |   6 |       39.1 |   11.1 |    17.9% | $0.42 |    $0.15 |     1.8 |
|  14 | codex  |        4 |   2 |       30 |  13 |   7 |       41.2 |   11.2 |    18.2% | $0.55 |    $0.16 |     2.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex       | Chao2     |         4 |        7 |        9.3 |    2.3 |    26.4% |       – |
| all sources | Chao2     |        31 |       37 |       14.0 |   15.5 |    19.1% |       – |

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
| D11 | Subpixel chunks saturate well before the requested density.                                                                                                         | packages/renderer/src/patterns/tileGeometry.ts:91 (tileGeometry)                                                                |     4 |     2 | low      |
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
| D23 | Released image-pattern IDs stay in memory until an unrelated image event                                                                                            | packages/renderer/src/patterns/resolveImage.ts:39 (sync)                                                                        |     7 |     4 | medium   |
| D24 | An image pattern drawn before delayed adoption can stay blank in a retained group                                                                                   | packages/renderer/src/patterns/resolveImage.ts:60 (onImageReady)                                                                |     7 |     1 | medium   |
| D25 | Tile hatch lines inherit an unrelated dash pattern from the canvas                                                                                                  | packages/renderer/src/patterns/tileGeometry.ts:186 (drawTileShapes)                                                             |     7 |     2 | low      |
| D26 | Renderer options permit a constructor call with no rendering surface                                                                                                | packages/renderer/src/rendererTypes.ts:92 (WeaselRendererOptions)                                                               |     7 |     3 | low      |
| D27 | The documented canvas mismatch check misses WebGL contexts from another realm                                                                                       | packages/renderer/src/rendererTypes.ts:99 (WeaselRendererOptions.gl)                                                            |     7 |     1 | low      |
| D28 | A temporary 2D canvas allocation failure is memoized, so the same tile stays suppressed after canvas allocation recovers                                            | packages/renderer/src/patterns/resolveSpec.ts:123 (build)                                                                       |     8 |     2 | medium   |
| D29 | The pick threshold documentation equates alpha with geometric coverage                                                                                              | packages/renderer/src/rendererTypes.ts:35 (RenderIdsOptions)                                                                    |     8 |     2 | low      |
| D30 | Stroke property tests never generate asymmetric per-anchor widths                                                                                                   | packages/renderer/src/pbt.fixture.ts:117 (stroke)                                                                               |     9 |     1 | low      |
| D31 | Reviving an unregistered built-in tile discards its still-cached bitmap                                                                                             | packages/renderer/src/patterns/resolveSpec.ts:143 (revive)                                                                      |    10 |     1 | low      |
| D32 | Drawing a swatch replaces the caller's current canvas path                                                                                                          | packages/renderer/src/patterns/tileGeometry.ts:186 (drawTileShapes)                                                             |    11 |     4 | medium   |
| D33 | Equivalent clamped tile sizes occupy separate bitmap cache entries                                                                                                  | packages/renderer/src/patterns/resolveSpec.ts:50 (specId)                                                                       |    11 |     1 | medium   |
| D34 | The offscreen canvas fake leaves drawing styles changed after restore                                                                                               | packages/renderer/src/patterns/test-utils/fakeOffscreenCanvas.ts:37 (makeOffCtx)                                                |    11 |     3 | low      |
| D35 | Image pattern draws acquire a new readiness subscription every time                                                                                                 | packages/renderer/src/patterns/resolveImage.ts:37 (sync)                                                                        |    12 |     1 | low      |
| D36 | A texture-registry subscriber can recursively rebuild the tile being published                                                                                      | packages/renderer/src/patterns/resolveSpec.ts:129 (build)                                                                       |    13 |     2 | medium   |
| D37 | Drawing a pattern swatch can paint outside the tile                                                                                                                 | packages/renderer/src/patterns/tileGeometry.ts:189 (drawTileShapes)                                                             |    14 |     1 | medium   |
| D38 | A retained group can keep a missing tile after rasterization recovers                                                                                               | packages/renderer/src/patterns/resolveSpec.ts:142 (revive)                                                                      |    14 |     1 | medium   |
