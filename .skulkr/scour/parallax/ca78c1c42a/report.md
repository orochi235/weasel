# parallax: saturation

Repeated blind reviews of the area `parallax` (6 files, 396 lines) at the frozen commit
`ca78c1c42a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 15%, the next defect would cost over $1.96, or 40 occasions have run.
Stopped: ready to fix: 7.6 known defects per thousand lines, at least 5. The next defect should cost about $1.47. `skulkr scour report parallax` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.09 |     0.2 |
|   2 | claude |        1 |   0 |        2 |   1 |   1 |        2.3 |    0.3 |    11.1% | $0.83 |    $0.50 |     1.3 |
|   3 | claude |        1 |   1 |        3 |   2 |   0 |        3.7 |    0.7 |    40.0% | $0.59 |    $0.53 |     1.3 |
|   4 | claude |        1 |   0 |        3 |   2 |   0 |        3.8 |    0.8 |    33.3% | $0.66 |    $0.75 |     1.6 |
|   5 | claude |        0 |   0 |        3 |   2 |   0 |        3.8 |    0.8 |    33.3% | $0.51 |    $0.92 |     1.6 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         1 |        2 |          – |      – |        – |       – |
| claude         | Chao2     |         4 |        2 |        2.0 |    0.0 |    25.0% |       – |
| all sources    | Chao2     |         5 |        3 |        3.8 |    0.8 |    33.3% |       – |
| codex × claude | Chapman   |         – |        3 |        3.5 |    0.5 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                     | where                                                                       | first | codex | claude | severity |
|-----|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Mutating the live options object returned by get changes drawing without notifying subscribers, and a later set with the mutated value is silent                           | packages/parallax/src/createParallaxPlane.ts:26                             |     1 |     1 |      3 | medium   |
| D2  | A non-invertible view with a collapsed untiled axis still draws world copies, bypassing the finite-span guard                                                              | packages/parallax/src/createTiledLayer.ts:111                               |     1 |     1 |      0 | low      |
| D3  | createParallaxLayer reads a caller's plain ParallaxOptions object live, so editing it after construction moves the layer at the next unrelated repaint and notifies nobody | packages/parallax/src/createParallaxLayer.ts:45 (createParallaxLayer, read) |     3 |     0 |      1 | low      |
