# stroke.ribbon: saturation

Repeated blind reviews of the area `stroke.ribbon` (7 files, 871 lines) at the frozen commit
`24267f500e`, with no fixes between them, from `claude`, `codex`.
Each occasion is one review, or one ingested report; its findings are matched against the ledger of distinct
defects so far. Reviews stop once fewer than 1 defect per thousand lines is estimated unseen, the chance that the next occasion
finds something new falls under 20%, the next defect would cost over $0.34, or 40 occasions have run.
Stopped: D9 has been found 5 times, so it goes to a spot fix first. The next defect should cost about $0.23. `skulkr scour report stroke.ribbon` rewrites this file from the ledger.

## Yield by occasion

The estimates on each row are Chao2 over every occasion up to it. "Unseen" is the estimated number of defects no
occasion has found; "next-new" is the chance the next occasion's finding is one of them. "$/defect" is what every
occasion up to the row has cost, divided by the distinct defects found so far.

|   # | source | findings | new | distinct |  Q1 |  Q2 | est. total | unseen | next-new |  cost | $/defect | minutes |
|----:|--------|---------:|----:|---------:|----:|----:|-----------:|-------:|---------:|------:|---------:|--------:|
|   1 | claude |        0 |   0 |        0 |   0 |   0 |          – |      – |        – | $0.82 |        – |     2.2 |
|   2 | claude |        3 |   3 |        2 |   2 |   0 |        2.5 |    0.5 |    33.3% | $0.97 |    $0.90 |     7.5 |
|   3 | claude |        4 |   2 |        4 |   3 |   1 |        5.0 |    1.0 |    45.0% | $1.44 |    $0.81 |     5.9 |
|   4 | claude |        3 |   1 |        5 |   4 |   0 |        9.5 |    4.5 |    46.8% | $0.66 |    $0.78 |     2.0 |
|   5 | claude |        1 |   0 |        5 |   4 |   0 |        9.8 |    4.8 |    42.9% | $0.58 |    $0.89 |     1.7 |
|   6 | claude |        2 |   0 |        5 |   3 |   1 |        6.3 |    1.3 |    26.5% | $0.88 |    $1.07 |     2.9 |
|   7 | codex  |        1 |   0 |        5 |   3 |   1 |        6.3 |    1.3 |    27.0% | $0.14 |    $1.10 |     0.1 |
|   8 | codex  |        3 |   3 |        8 |   6 |   1 |       14.6 |    6.6 |    44.1% | $0.36 |    $0.73 |     1.4 |
|   9 | codex  |        4 |   1 |        9 |   4 |   4 |       10.8 |    1.8 |    18.8% | $0.37 |    $0.69 |     1.5 |
|  10 | codex  |        5 |   1 |       10 |   4 |   2 |       13.6 |    3.6 |    16.4% | $0.34 |    $0.66 |     1.6 |
|  11 | codex  |        7 |   2 |       12 |   6 |   2 |       20.2 |    8.2 |    20.8% | $0.34 |    $0.58 |     1.6 |
|  12 | codex  |        3 |   1 |       13 |   6 |   3 |       18.5 |    5.5 |    18.3% | $0.34 |    $0.56 |     1.5 |

## Estimates

Chao2 over one source is a floor for what that reviewer can find: its reviews resemble each other, so it misses
the same things every time. Chapman between two sources is better while they find different kinds of defect.

| over           | estimator | occasions | distinct | est. total | unseen | next-new | overlap |
|----------------|-----------|----------:|---------:|-----------:|-------:|---------:|--------:|
| codex          | Chao2     |         6 |        8 |        9.9 |    1.9 |    11.8% |       – |
| all sources    | Chao2     |        13 |       13 |       12.0 |   40.0 |    75.5% |       – |
| claude × codex | Chapman   |         – |       13 |       53.0 |   40.0 |        – |       0 |

## Defects

Each source's column counts the occasions that found the defect.

| id  | defect                                                                                                                                                | where                                                                                                                                                                         | first | claude | codex | severity |
|-----|-------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------:|-------:|------:|----------|
| D1  | Metric normalization yields NaN when squaring a large anisotropic coefficient overflows while the determinant is finite                               | packages/stroke/src/tessellate/metric.ts:69                                                                                                                                   |     7 |      0 |     1 | low      |
| D2  | A large finite uniform similarity overflows the determinant and is reported singular                                                                  | packages/stroke/src/tessellate/metric.ts:69                                                                                                                                   |     7 |      0 |     1 | low      |
| D3  | A rect's inner/outer stroke with vertexWidths or a nib is offset by the uniform width but still reported as aligned                                   | packages/stroke/src/tessellate/stroke.ts:127 (strokePolylines), packages/stroke/src/tessellate/stroke.ts:166 (ribbonAligns)                                                   |     2 |      5 |     0 | medium   |
| D4  | A nib's direction is read in the metric's space for a rect but in world space for every other path                                                    | packages/stroke/src/tessellate/stroke.ts:136 (strokePolylines), packages/stroke/src/tessellate/nib.ts:30 (applyNib)                                                           |     2 |      3 |     1 | medium   |
| D5  | Miter limit is sized only by the incoming segment's outer edge, so a corner between two widths gets a miter or a bevel depending on drawing direction | packages/stroke/src/tessellate/ribbon.ts:178 (emitJoin)                                                                                                                       |     2 |      2 |     0 | medium   |
| D6  | The varying-width bevel test compares taper within one segment, but varyingWidthJoinThreshold is documented as a ratio between adjacent segments      | packages/stroke/src/tessellate/ribbon.ts:163 (emitJoin)                                                                                                                       |     3 |      1 |     0 | low      |
| D7  | A NaN nib ratio or angle makes every width, and so every vertex, NaN                                                                                  | packages/stroke/src/tessellate/nib.ts:13 (nibWidthScale)                                                                                                                      |     3 |      1 |     0 | low      |
| D8  | When the outer edge is offset past half width, the miter limit is compared against a negative half width and every miter join becomes a bevel         | packages/stroke/src/tessellate/ribbon.ts:172 (emitJoin)                                                                                                                       |     4 |      1 |     0 | low      |
| D9  | Round joins lose their sweep when an outer edge reaches the centerline                                                                                | packages/stroke/src/tessellate/ribbon.ts:299 (emitRoundJoin)                                                                                                                  |     8 |      0 |     5 | medium   |
| D10 | Caps and bevel and round joins are emitted with reversed triangle winding                                                                             | packages/stroke/src/tessellate/ribbon.ts:69 (emitCap), packages/stroke/src/tessellate/ribbon.ts:324 (emitRoundJoin), packages/stroke/src/tessellate/ribbon.ts:342 (emitBevel) |     8 |      0 |     4 | medium   |
| D11 | Inner-aligned rectangles with bevel joins leave holes at their authored corners                                                                       | packages/stroke/src/tessellate/stroke.ts:204 (alignedRect)                                                                                                                    |     8 |      0 |     4 | medium   |
| D12 | A dash boundary can turn a forced bevel back into a miter                                                                                             | packages/stroke/src/tessellate/stroke.ts:115 (ribbonRuns)                                                                                                                     |     9 |      0 |     2 | medium   |
| D13 | A miter can extend along the outgoing segment when its width jumps                                                                                    | packages/stroke/src/tessellate/ribbon.ts:233 (emitJoin)                                                                                                                       |    10 |      0 |     1 | medium   |
| D14 | Dot rings cancel overlapping stroke outlines                                                                                                          | packages/stroke/src/tessellate/ribbonRings.ts:41 (dotRing)                                                                                                                    |    11 |      0 |     1 | medium   |
| D15 | Miter tips leave the actual edge lines on tapers below the bevel threshold                                                                            | packages/stroke/src/tessellate/ribbon.ts:233 (emitJoin)                                                                                                                       |    11 |      0 |     2 | medium   |
| D16 | A round join between segments with sharply different nib widths folds its fan outside the stroke outline                                              | packages/stroke/src/tessellate/ribbon.ts:291 (emitRoundJoin)                                                                                                                  |    12 |      0 |     1 | medium   |
