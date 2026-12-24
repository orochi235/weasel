# parallax: saturation

Repeated blind reviews of the area `parallax` (6 files, 396 lines) at the frozen commit
`ca78c1c42a`, with no fixes between them, from `codex`, `claude`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.32, or 40 occasions have run.
Stopped: D4 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.26. `skulkr scour report parallax` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | codex  |        2 |   2 |        2 |   2 |   0 |          – |      – |        – | $0.17 |    $0.09 |     0.2 |
|   2 | claude |        1 |   0 |        2 |   1 |   1 |        2.0 |    0.0 |    11.1% | $0.83 |    $0.50 |     1.3 |
|   3 | claude |        1 |   1 |        3 |   2 |   0 |        3.7 |    0.7 |    20.0% | $0.59 |    $0.53 |     1.3 |
|   4 | claude |        1 |   0 |        3 |   2 |   0 |        3.8 |    0.8 |    20.0% | $0.66 |    $0.75 |     1.6 |
|   5 | claude |        0 |   0 |        3 |   2 |   0 |        3.8 |    0.8 |    22.2% | $0.51 |    $0.92 |     1.6 |
|   6 | codex  |        2 |   2 |        5 |   4 |   0 |       10.0 |    5.0 |    44.1% | $0.15 |    $0.58 |     0.2 |
|   7 | codex  |        5 |   3 |        8 |   5 |   2 |       13.4 |    5.4 |    33.9% | $0.27 |    $0.40 |     1.2 |
|   8 | codex  |        4 |   1 |        9 |   4 |   2 |       12.5 |    3.5 |    19.4% | $0.25 |    $0.38 |     0.9 |
|   9 | codex  |        5 |   0 |        9 |   3 |   1 |       10.3 |    1.3 |    12.0% | $0.25 |    $0.41 |     0.9 |
|  10 | codex  |        6 |   1 |       10 |   4 |   0 |       15.4 |    5.4 |    12.8% | $0.26 |    $0.40 |     1.0 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         5 |        7 |        7.8 |    0.8 |     5.8% |       – |
| all sources    | Chao2     |        10 |       10 |       10.0 |    5.4 |    12.8% |       – |
| codex × claude | Chapman   |         – |       10 |       14.0 |    4.0 |        – |       1 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                                               | where                                                                                    | first | codex | claude | severity |
|-----|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|------:|------:|-------:|----------|
| D1  | Mutating the live options object returned by get changes drawing without notifying subscribers, and a later set with the mutated value is silent                                     | packages/parallax/src/createParallaxPlane.ts:26                                          |     1 |     1 |      3 | medium   |
| D2  | A non-invertible view with a collapsed untiled axis still draws world copies, bypassing the finite-span guard                                                                        | packages/parallax/src/createTiledLayer.ts:111                                            |     1 |     1 |      0 | low      |
| D3  | createParallaxLayer reads a caller's plain ParallaxOptions object live, so editing it after construction moves the layer at the next unrelated repaint and notifies nobody           | packages/parallax/src/createParallaxLayer.ts:45 (createParallaxLayer, read)              |     3 |     0 |      1 | low      |
| D4  | createParallaxLayer's subscribe attaches the child layer subscriptions before the plane subscription, so if the plane subscription throws, the child subscriptions are left attached | packages/parallax/src/createParallaxLayer.ts:54 (createParallaxLayer, subscribe)         |     6 |     5 |      0 | medium   |
| D5  | The cleanup returned by createParallaxLayer's subscribe stops at a throwing child cleanup, so the plane listener is never removed                                                    | packages/parallax/src/createParallaxLayer.ts:54 (createParallaxLayer, subscribe cleanup) |     6 |     5 |      0 | medium   |
| D6  | Nested parallax wrappers lose or share their tile pyramids                                                                                                                           | packages/parallax/src/createParallaxLayer.ts:63 (createParallaxLayer)                    |     7 |     4 |      0 | medium   |
| D7  | Periodic wrapping silently disables a source's tile pyramid                                                                                                                          | packages/parallax/src/createTiledLayer.ts:136 (createTiledLayer)                         |     7 |     1 |      0 | medium   |
| D8  | An overshrunk cell can still produce a visible copy                                                                                                                                  | packages/parallax/src/tileRange.ts:26 (tileRange)                                        |     7 |     4 |      0 | low      |
| D9  | Clearing a plane option that is already at its default emits a redraw, because sameOpts treats the cleared and default values as different                                           | packages/parallax/src/createParallaxPlane.ts:53 (sameOpts)                               |     8 |     3 |      0 | low      |
| D10 | The recording fixture emits an invisible rectangle                                                                                                                                   | packages/parallax/src/pbt.fixture.ts:56 (recordingSource)                                |    10 |     1 |      0 | low      |
