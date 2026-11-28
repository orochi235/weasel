# scale: saturation

Repeated blind reviews of the area `scale` (12 files, 883 lines) at the frozen commit
`568f19b0a5`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 15%, the next defect would cost over $1.96, or 40 occasions have run.
Stopped: ready to fix: 13.6 known defects per thousand lines, at least 5. The next defect should cost about $0.51. `skulkr scour report scale` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        3 |   3 |        3 |   3 |   0 |          – |      – |        – | $0.24 |    $0.08 |     0.2 |
|   2 | claude |        3 |   2 |        5 |   4 |   1 |        9.0 |    4.0 |    44.4% | $1.06 |    $0.26 |     2.7 |
|   3 | claude |        3 |   1 |        6 |   4 |   1 |       11.3 |    5.3 |    35.6% | $1.08 |    $0.40 |     4.7 |
|   4 | claude |        3 |   3 |        9 |   7 |   1 |       27.4 |   18.4 |    53.3% | $0.67 |    $0.34 |     2.6 |
|   5 | claude |        3 |   3 |       12 |   9 |   2 |       28.2 |   16.2 |    50.6% | $0.84 |    $0.32 |     3.3 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        3 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |       10 |       16.1 |    6.1 |    41.9% |       – |
| all sources    | Chao2     |         5 |       12 |       28.2 |   16.2 |    50.6% |       – |
| codex × claude | Chapman   |         – |       12 |       21.0 |    9.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                     | where                                                                                | first | codex | claude | severity |
|-----|------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Inverse mapping divides by the raw range difference, which overflows on a wide finite range: the midpoint inverts to domain[0] and the far endpoint to NaN | packages/scale/src/linear.ts:170                                                     |     1 |     1 |      0 | medium   |
| D2  | onGrid sets decimal places from the step's magnitude, so a step of 0.25 rounds 0.75 to 0.8 and stepTicks returns ticks off the grid or out of bounds       | packages/scale/src/linear.ts:72 (onGrid)                                             |     1 |     1 |      0 | medium   |
| D3  | The log scale constructor builds the full unthinned powerTicks array only to test whether it has two entries, which blows up for a base near 1             | packages/scale/src/log.ts:59 (constructor)                                           |     1 |     1 |      2 | medium   |
| D4  | niceDomain leaves a single-value domain's far end unrounded                                                                                                | packages/scale/src/linear.ts:126 (niceDomain)                                        |     2 |     0 |      1 | medium   |
| D5  | tickDecimals caps at 20 places, so ticks below 1e-20 all label as zeros                                                                                    | packages/scale/src/tickFormat.ts:12 (tickDecimals)                                   |     2 |     0 |      2 | low      |
| D6  | A log scale over a domain narrow for its magnitude places and inverts values with visible precision error                                                  | packages/scale/src/log.ts:36 (logScale along), packages/scale/src/log.ts:79 (invert) |     3 |     0 |      1 | low      |
| D7  | A seconds-unit time axis never marks the day it crosses into, unlike the minute and hour units                                                             | packages/scale/src/time.ts:97 (formatInstant)                                        |     4 |     0 |      1 | low      |
| D8  | formatInstant leaves years 0–999 unpadded, so their labels are not ISO dates                                                                               | packages/scale/src/time.ts:89 (formatInstant)                                        |     4 |     0 |      1 | low      |
| D9  | The exported stepTicks has no bound and keeps running when the step is very small next to the span                                                         | packages/scale/src/linear.ts:83 (stepTicks)                                          |     4 |     0 |      2 | low      |
| D10 | spacedTicks has no cap on tick count, so a tiny minSpacing or a large negative inset hangs                                                                 | packages/scale/src/linear.ts:107 (spacedTicks)                                       |     5 |     0 |      1 | low      |
| D11 | Exported stepTicks returns [] for a negative step instead of ticking or rejecting it                                                                       | packages/scale/src/linear.ts:82 (stepTicks)                                          |     5 |     0 |      1 | low      |
| D12 | timeScale gives zero or one tick across any domain shorter than about two seconds                                                                          | packages/scale/src/time.ts:32 (INTERVALS / intervalFor)                              |     5 |     0 |      1 | low      |
