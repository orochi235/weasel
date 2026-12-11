# dither: saturation

Repeated blind reviews of the area `dither` (15 files, 597 lines) at the frozen commit
`e368628b30`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $2.54, or 40 occasions have run.
Not stopped yet. The next defect should cost about $1.11. `skulkr scour report dither` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        1 |   1 |        1 |   1 |   0 |          – |      – |        – | $0.16 |    $0.16 |     0.1 |
|   2 | claude |        1 |   1 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $1.00 |    $0.58 |     1.8 |
|   3 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    16.7% | $0.68 |    $0.92 |     2.0 |
|   4 | claude |        1 |   1 |        3 |   2 |   1 |        3.4 |    0.4 |    37.5% | $0.57 |    $0.80 |     1.5 |
|   5 | claude |        1 |   0 |        3 |   2 |   0 |        3.8 |    0.8 |    26.7% | $0.64 |    $1.02 |     2.0 |
|   6 | claude |        2 |   0 |        3 |   1 |   1 |        3.0 |    0.0 |    10.2% | $0.75 |    $1.27 |     2.3 |
|   7 | codex  |        1 |   0 |        3 |   0 |   2 |        3.0 |    0.0 |     0.0% | $0.13 |    $1.31 |     0.1 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         2 |        1 |        1.0 |    0.0 |     0.0% |       – |
| claude         | Chao2     |         5 |        2 |        2.0 |    0.0 |     0.0% |       – |
| all sources    | Chao2     |         7 |        3 |        7.0 |    2.0 |    40.0% |       – |
| codex × claude | Chapman   |         – |        3 |        5.0 |    2.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                                         | where                                                                                               | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | A zero-area protection mask (width 0, large height) still allocates a backing bitmap at the nonzero dimension, which can exceed the device image-size limit instead of using a 1×1 placeholder | packages/dither/src/gpu/createProtectTexture.ts:21 (createProtectTexture)                           |     1 |     2 |      0 | low      |
| D2  | deviceGrid's documented node-draw dpr (ctx.pixelScale / view.scale.x) gives the wrong grid for a flipped-x or unevenly scaled view                                                             | packages/dither/src/gpu/deviceGrid.ts:10 (deviceGrid doc comment)                                   |     2 |     0 |      4 | medium   |
| D3  | A NaN threshold is accepted without validation and silently produces an all-blank mask on both the CPU and GPU paths                                                                           | packages/dither/src/ditherPixels.ts:8 (ditherPixels); packages/dither/src/gpu/dither.ts:72 (dither) |     4 |     0 |      2 | low      |
