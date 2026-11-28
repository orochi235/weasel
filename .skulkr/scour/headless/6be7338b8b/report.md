# headless: saturation

Repeated blind reviews of the area `headless` (11 files, 630 lines) at the frozen commit
`6be7338b8b`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 15%, the next defect would cost over $1.96, or 40 occasions have run.
Stopped: ready to fix: 6.3 known defects per thousand lines, at least 5. The next defect should cost about $1.18. `skulkr scour report headless` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.18 |    $0.09 |     0.2 |
|   2 | claude |        1 |   0 |        2 |   1 |   1 |        2.3 |    0.3 |    11.1% | $1.20 |    $0.69 |     2.4 |
|   3 | claude |        1 |   0 |        2 |   1 |   0 |        2.0 |    0.0 |    25.0% | $0.60 |    $0.98 |     1.4 |
|   4 | claude |        1 |   0 |        2 |   1 |   0 |        2.0 |    0.0 |    20.0% | $0.73 |    $1.35 |     1.9 |
|   5 | claude |        3 |   2 |        4 |   3 |   0 |        6.4 |    2.4 |    37.5% | $0.63 |    $0.83 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        3 |        3.8 |    0.8 |    33.3% |       – |
| all sources    | Chao2     |         5 |        4 |        6.4 |    2.4 |    37.5% |       – |
| codex × claude | Chapman   |         – |        4 |        5.0 |    1.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                      | where                                                                              | first | codex | claude | severity |
|-----|---------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | holdsTypedArray spreads every array member into one push call, so a snapshot with a nodes array past the argument-count limit throws        | packages/headless/src/protocol.ts:67 (holdsTypedArray)                             |     1 |     1 |      4 | medium   |
| D2  | a second dispose call resolves immediately while the first is still closing the browser or context                                          | packages/headless/src/host.ts:162 (dispose)                                        |     1 |     1 |      0 | low      |
| D3  | a render retrying past a gone page can launch a browser after dispose, and nothing ever closes it                                           | packages/headless/src/host.ts:113 (call), packages/headless/src/host.ts:137 (live) |     5 |     0 |      1 | low      |
| D4  | usable() reports true right after a replaced session, so a page whose WebGL Chromium refused fails one more render before the host drops it | packages/headless/src/page.ts:44-53 (openSession / usable)                         |     5 |     0 |      1 | low      |
