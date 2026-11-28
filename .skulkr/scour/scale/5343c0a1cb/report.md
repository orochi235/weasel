# scale: saturation

Repeated blind reviews of the area `scale` (12 files, 923 lines) at the frozen commit
`5343c0a1cb`, with no fixes between them, from `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 15%, the next defect would cost over $1.97, or 40 occasions have run.
Stopped: ready to fix: 5.4 known defects per thousand lines, at least 5. The next defect should cost about $3.37. `skulkr scour report scale` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $1.34 |    $0.45 |     4.6 |
|   2 | claude |        1 |   1 |        4 |   4 |   0 |        7.0 |    3.0 |   100.0% | $0.79 |    $0.53 |     2.8 |
|   3 | claude |        2 |   1 |        5 |   4 |   1 |       10.3 |    5.3 |    53.3% | $0.67 |    $0.56 |     2.3 |
|   4 | claude |        2 |   0 |        5 |   3 |   1 |        8.4 |    3.4 |    30.7% | $0.76 |    $0.71 |     2.7 |
|   5 | claude |        1 |   0 |        5 |   2 |   2 |        5.8 |    0.8 |    14.8% | $0.66 |    $0.84 |     2.4 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over        | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|-------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| claude      | Chao2     |         5 |        5 |        5.8 |    0.8 |    14.8% |       – |
| all sources | Chao2     |         5 |        5 |        5.8 |    0.8 |    14.8% |       – |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                               | first | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------|------:|-------:|----------|
| D1  | warpTicks is quadratic in the tick count, so a large `count` hangs a pow or warp scale's `ticks`                                            | packages/scale/src/warp.ts:72 (warpTicks)           |     1 |      3 | low      |
| D2  | formatInstant writes years past 9999 without ISO 8601's `+`, so they don't sort as years                                                    | packages/scale/src/time.ts:105 (isoYear)            |     1 |      1 | low      |
| D3  | logScale accepts an infinite domain end and maps every value to NaN instead of throwing                                                     | packages/scale/src/log.ts:28 (logScale)             |     1 |      1 | low      |
| D4  | A log axis over two decades whose domain doesn't start on a power of the base gets only two ticks, where one starting on a power gets seven | packages/scale/src/log.ts:52 (logScale, powerTicks) |     2 |      2 | medium   |
| D5  | A log scale spanning up to two decades with only one power of the base inside falls back to linear ticks, leaving most of the axis bare     | packages/scale/src/log.ts:69 (logScale, `linear`)   |     3 |      2 | medium   |
